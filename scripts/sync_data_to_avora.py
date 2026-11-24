import uuid
import datetime
import decimal
import re
import psycopg2
from psycopg2.extras import RealDictCursor

def get_conns():
    dts_conn = psycopg2.connect(
        dbname="designers_task_scheduler",
        user="postgres",
        password="postgres",
        host="localhost",
        port=5432
    )
    avora_conn = psycopg2.connect(
        dbname="avora",
        user="postgres",
        password="postgres",
        host="localhost",
        port=5432
    )
    return dts_conn, avora_conn

def parse_date(val):
    if not val:
        return None
    val = str(val).strip()
    # Try YYYY-MM-DD
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})", val)
    if m:
        try:
            return datetime.date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        except Exception:
            pass
    # Try DD-MM-YYYY or DD/MM/YYYY
    m = re.match(r"^(\d{1,2})[-/](\d{1,2})[-/](\d{4})", val)
    if m:
        try:
            return datetime.date(int(m.group(3)), int(m.group(2)), int(m.group(1)))
        except Exception:
            pass
    return None

def parse_datetime(val):
    d = parse_date(val)
    if d:
        return datetime.datetime(d.year, d.month, d.day, 12, 0, 0, tzinfo=datetime.timezone.utc)
    return datetime.datetime.now(datetime.timezone.utc)

def sync_all_data():
    dts_conn, avora_conn = get_conns()
    dts_cur = dts_conn.cursor(cursor_factory=RealDictCursor)
    avora_cur = avora_conn.cursor(cursor_factory=RealDictCursor)

    now = datetime.datetime.now(datetime.timezone.utc)

    # 1. Map all employees in Avora by employee_code & user_id
    avora_cur.execute("SELECT id, user_id, employee_code, first_name, last_name, email FROM employees;")
    employees = avora_cur.fetchall()
    emp_by_code = {e["employee_code"]: str(e["id"]) for e in employees}
    emp_by_user_id = {str(e["user_id"]): str(e["id"]) for e in employees if e["user_id"]}
    print(f"[Avora] Found {len(employees)} employees available for assignment.")

    # 2. Sync Customers from enquiries_register & accounts_quotations
    print("\n--- 1. Syncing Customers ---")
    dts_cur.execute("""
        SELECT DISTINCT client_name, client_phone, client_email, site_location, project_name 
        FROM enquiries_register 
        WHERE client_name IS NOT NULL AND TRIM(client_name) != '';
    """)
    client_rows = dts_cur.fetchall()

    customer_map = {} # client_name -> customer_uuid
    cust_idx = 100

    for cr in client_rows:
        name = cr["client_name"].strip()
        phone = cr["client_phone"].strip() if cr["client_phone"] else None
        email = cr["client_email"].strip().lower() if cr["client_email"] else ""
        address = cr["site_location"].strip() if cr["site_location"] else None
        company = cr["project_name"].strip() if cr["project_name"] else name

        if not email:
            slug = re.sub(r"[^a-z0-9]", ".", name.lower())
            email = f"{slug}.{cust_idx}@client.internal"

        # Check existing customer in Avora
        avora_cur.execute("SELECT id, customer_code FROM customers WHERE name = %s OR email = %s;", (name, email))
        exist = avora_cur.fetchone()

        if exist:
            cust_id = str(exist["id"])
        else:
            cust_id = str(uuid.uuid4())
            code = f"CUST-{cust_idx:03d}"
            cust_idx += 1
            avora_cur.execute("""
                INSERT INTO customers (id, customer_code, name, company_name, email, phone, address, created_at, updated_at, is_deleted)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, FALSE)
                ON CONFLICT (customer_code) DO NOTHING;
            """, (cust_id, code, name, company, email, phone, address, now, now))

        customer_map[name.lower()] = cust_id

    avora_conn.commit()
    print(f"[Customers] Mapped {len(customer_map)} unique customers into Avora.")

    # 3. Sync Enquiries from enquiries_register
    print("\n--- 2. Syncing Enquiries ---")
    dts_cur.execute("SELECT * FROM enquiries_register ORDER BY id;")
    enquiry_rows = dts_cur.fetchall()

    enquiry_map = {} # project_name/id -> enquiry_uuid
    synced_enq = 0

    for er in enquiry_rows:
        eid = er["id"]
        sl = er["sl_no"] or eid
        p_name = (er["project_name"] or f"Project #{eid}").strip()
        client = (er["client_name"] or "Direct Client").strip()
        c_uuid = customer_map.get(client.lower())

        if not c_uuid:
            # Fallback customer
            c_uuid = list(customer_map.values())[0] if customer_map else None

        # Employee assignment
        designer_id = er["designer_id"]
        emp_uuid = emp_by_code.get(f"EMP{designer_id:03d}") if designer_id else None
        if not emp_uuid:
            emp_uuid = list(emp_by_code.values())[0] if emp_by_code else None

        raw_status = (er["status"] or "Pending").strip().lower()
        if any(w in raw_status for w in ["approved", "confirmed", "advance paid"]):
            status = "Converted"
        elif any(w in raw_status for w in ["quote done", "assigned", "details pending"]):
            status = "Qualified"
        elif "reject" in raw_status or "cancel" in raw_status:
            status = "Rejected"
        else:
            status = "Pending"

        enq_num = f"ENQ-{sl:04d}"
        budget = decimal.Decimal(str(er["quotation_amount"] or er["design_advance_amount"] or 0))
        created_at = parse_datetime(er["created_at"] or er["start_date"])

        # Check existing in Avora
        avora_cur.execute("SELECT id FROM enquiries WHERE enquiry_number = %s;", (enq_num,))
        exist = avora_cur.fetchone()

        if exist:
            enq_uuid = str(exist["id"])
            avora_cur.execute("""
                UPDATE enquiries
                SET customer_id = %s, assigned_employee_id = %s, status = %s,
                    requirement_summary = %s, estimated_budget = %s, updated_at = %s
                WHERE id = %s;
            """, (c_uuid, emp_uuid, status, p_name, budget, now, enq_uuid))
        else:
            enq_uuid = str(uuid.uuid4())
            avora_cur.execute("""
                INSERT INTO enquiries (id, enquiry_number, customer_id, assigned_employee_id, status, source,
                                      requirement_summary, estimated_budget, priority, created_at, updated_at, is_deleted)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, FALSE);
            """, (enq_uuid, enq_num, c_uuid, emp_uuid, status, er["reference"] or "Direct",
                  p_name, budget, (er["priority"] or "Medium").capitalize(), created_at, now))

        enquiry_map[eid] = enq_uuid
        enquiry_map[p_name.lower()] = enq_uuid
        synced_enq += 1

    avora_conn.commit()
    print(f"[Enquiries] Successfully synced {synced_enq} enquiries into Avora.")

    # 4. Sync Design Tasks (all 553 tasks) into Avora Designs
    print("\n--- 3. Syncing Design Tasks ---")
    dts_cur.execute("SELECT * FROM tasks ORDER BY id;")
    task_rows = dts_cur.fetchall()

    synced_designs = 0
    for t in task_rows:
        tid = t["id"]
        title = (t["title"] or f"Task #{tid}").strip()
        desc = (t["description"] or "").strip()
        user_id = t["user_id"]
        designer_emp_uuid = emp_by_code.get(f"EMP{user_id:03d}")

        raw_status = (t["status"] or "pending").strip().lower()
        if raw_status == "completed":
            status = "Completed"
        elif raw_status == "incomplete":
            status = "Under Review"
        else:
            status = "In Progress"

        priority = (t["priority"] or "medium").capitalize()
        act_secs = t["total_active_seconds"] or 0
        hours_calc = round(act_secs / 3600.0, 2)
        if hours_calc > 999.99:
            hours_calc = 999.99
        actual_hours = decimal.Decimal(str(hours_calc))
        est_hours = decimal.Decimal("8.00")

        exp_date = parse_date(t["task_date"])
        comp_at = parse_datetime(t["completed_at"]) if t["completed_at"] else None
        created_at = parse_datetime(t["created_at"] or t["task_date"])

        d_num = f"D-{tid:04d}"

        # Try linking enquiry by title search
        enq_id = None
        for p_key, e_uuid in enquiry_map.items():
            if isinstance(p_key, str) and (p_key in title.lower() or title.lower() in p_key):
                enq_id = e_uuid
                break

        avora_cur.execute("SELECT id FROM designs WHERE design_number = %s;", (d_num,))
        exist = avora_cur.fetchone()

        if exist:
            d_uuid = str(exist["id"])
            avora_cur.execute("""
                UPDATE designs
                SET title = %s, description = %s, assigned_designer_id = %s, status = %s,
                    priority = %s, actual_hours = %s, expected_completion_date = %s,
                    completed_at = %s, updated_at = %s
                WHERE id = %s;
            """, (title, desc, designer_emp_uuid, status, priority, actual_hours, exp_date, comp_at, now, d_uuid))
        else:
            d_uuid = str(uuid.uuid4())
            avora_cur.execute("""
                INSERT INTO designs (id, design_number, enquiry_id, assigned_designer_id, title, description,
                                     status, priority, estimated_hours, actual_hours, expected_completion_date,
                                     completed_at, created_at, updated_at, is_deleted)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, FALSE);
            """, (d_uuid, d_num, enq_id, designer_emp_uuid, title, desc, status, priority,
                  est_hours, actual_hours, exp_date, comp_at, created_at, now))

        synced_designs += 1

    avora_conn.commit()
    print(f"[Designs] Successfully synced {synced_designs} design tasks into Avora.")

    # 5. Sync Quotations from accounts_quotations
    print("\n--- 4. Syncing Quotations ---")
    dts_cur.execute("SELECT * FROM accounts_quotations ORDER BY id;")
    quote_rows = dts_cur.fetchall()

    synced_quotes = 0
    for qr in quote_rows:
        qid = qr["id"]
        q_no = qr["quotation_no"] or f"QT-{qid:04d}"
        c_name = (qr["client_name"] or "Direct Client").strip()
        c_uuid = customer_map.get(c_name.lower()) or list(customer_map.values())[0]

        amt = decimal.Decimal(str(qr["estimated_amount"] or 0))
        created_at = parse_datetime(qr["quotation_date"] or qr["created_at"])
        valid_until = parse_date(qr["valid_until"])

        raw_stat = (qr["status"] or "Pending").capitalize()
        status = "Approved" if "approved" in raw_stat.lower() else "Sent"

        avora_cur.execute("SELECT id FROM quotations WHERE quotation_number = %s;", (q_no,))
        exist = avora_cur.fetchone()

        if not exist:
            q_uuid = str(uuid.uuid4())
            avora_cur.execute("""
                INSERT INTO quotations (id, quotation_number, revision_number, customer_id, status,
                                        subtotal, discount_rate, discount_amount, tax_rate, tax_amount,
                                        total_amount, currency, valid_until, created_at, updated_at, is_deleted)
                VALUES (%s, %s, 1, %s, %s, %s, 0, 0, 18.0, %s, %s, 'INR', %s, %s, %s, FALSE);
            """, (q_uuid, q_no, c_uuid, status, amt, round(amt * decimal.Decimal("0.18"), 2),
                  round(amt * decimal.Decimal("1.18"), 2), valid_until, created_at, now))
            synced_quotes += 1

    avora_conn.commit()
    print(f"[Quotations] Synced {synced_quotes} quotations into Avora.")

    # Verification in Avora
    print("\n================ Avora Database Verification ================")
    for tbl in ["users", "employees", "customers", "enquiries", "designs", "quotations"]:
        avora_cur.execute(f"SELECT COUNT(*) AS c FROM {tbl};")
        count = avora_cur.fetchone()["c"]
        print(f"Table '{tbl}': {count} total rows")

    dts_cur.close()
    dts_conn.close()
    avora_cur.close()
    avora_conn.close()

if __name__ == "__main__":
    sync_all_data()
