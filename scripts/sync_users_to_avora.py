import uuid
import datetime
import psycopg2
from psycopg2.extras import RealDictCursor
import bcrypt

def get_db_conns():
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

def sync_users():
    dts_conn, avora_conn = get_db_conns()
    dts_cur = dts_conn.cursor(cursor_factory=RealDictCursor)
    avora_cur = avora_conn.cursor(cursor_factory=RealDictCursor)

    # 1. Fetch all roles in Avora
    avora_cur.execute("SELECT id, name FROM roles;")
    roles = {row["name"]: str(row["id"]) for row in avora_cur.fetchall()}
    print(f"[Avora] Loaded {len(roles)} roles: {list(roles.keys())}")

    # 2. Fetch all departments in Avora
    avora_cur.execute("SELECT id, name FROM departments;")
    departments = {row["id"]: row["name"] for row in avora_cur.fetchall()}
    print(f"[Avora] Loaded {len(departments)} departments: {list(departments.keys())}")

    # 3. Fetch all 77 users from designers_task_scheduler
    dts_cur.execute("""
        SELECT id, name, role, specialization, department, email, phone, password, status 
        FROM users 
        ORDER BY id;
    """)
    dts_users = dts_cur.fetchall()
    print(f"[Designers Task Scheduler] Loaded {len(dts_users)} users.")

    synced_count = 0
    now = datetime.datetime.now(datetime.timezone.utc)

    for u in dts_users:
        u_id = u["id"]
        name = (u["name"] or "").strip()
        role = (u["role"] or "").strip().lower()
        spec = (u["specialization"] or "").strip()
        email = (u["email"] or "").strip().lower()
        phone = (u["phone"] or "").strip() if u["phone"] else None
        raw_password = (u["password"] or "Staff@123").strip()
        status = (u["status"] or "active").strip().lower()
        is_active = (status == "active")

        # Fallback email if missing
        if not email:
            safe_name = name.lower().replace(" ", ".").replace("&", "and")
            email = f"{safe_name}.{u_id}@company.internal"

        # Determine Superuser / Admin status
        is_superuser = role in ["director", "developer", "admin"]

        # Map to Avora Role
        if role in ["director", "developer", "admin"]:
            target_role_name = "Administrator"
            target_dept = "designs"
        elif role in ["manager", "front_office"]:
            target_role_name = "Management"
            target_dept = "enquiries"
        elif role == "accounts":
            target_role_name = "Sales / Accounts"
            target_dept = "quotations"
        elif "production" in role or "workshop" in role:
            target_role_name = "Production Manager"
            target_dept = "production"
        else:
            target_role_name = "Design Team"
            target_dept = "designs"

        role_uuid = roles.get(target_role_name) or roles.get("Design Team")

        # Hash password with bcrypt
        hashed_password = bcrypt.hashpw(raw_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

        # Check if user exists in Avora by email
        avora_cur.execute("SELECT id FROM users WHERE email = %s;", (email,))
        existing_user = avora_cur.fetchone()

        if existing_user:
            user_uuid = str(existing_user["id"])
            avora_cur.execute("""
                UPDATE users 
                SET full_name = %s, hashed_password = %s, is_active = %s, is_superuser = %s, updated_at = %s
                WHERE id = %s;
            """, (name, hashed_password, is_active, is_superuser, now, user_uuid))
        else:
            user_uuid = str(uuid.uuid4())
            avora_cur.execute("""
                INSERT INTO users (id, email, hashed_password, full_name, is_active, is_superuser, created_at, updated_at)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s);
            """, (user_uuid, email, hashed_password, name, is_active, is_superuser, now, now))

        # Assign Role in user_roles
        if role_uuid:
            avora_cur.execute("""
                INSERT INTO user_roles (user_id, role_id)
                VALUES (%s, %s)
                ON CONFLICT (user_id, role_id) DO NOTHING;
            """, (user_uuid, role_uuid))

        # Split name for Employee record
        parts = name.split(None, 1)
        first_name = parts[0] if len(parts) > 0 else name
        last_name = parts[1] if len(parts) > 1 else ""
        emp_code = f"EMP{u_id:03d}"
        designation = spec or role.capitalize()

        # Insert or update employee record
        avora_cur.execute("SELECT id FROM employees WHERE user_id = %s OR employee_code = %s;", (user_uuid, emp_code))
        existing_emp = avora_cur.fetchone()

        if existing_emp:
            avora_cur.execute("""
                UPDATE employees 
                SET user_id = %s, first_name = %s, last_name = %s, email = %s, phone = %s,
                    department_id = %s, designation = %s, is_active = %s, updated_at = %s
                WHERE id = %s;
            """, (user_uuid, first_name, last_name, email, phone, target_dept, designation, is_active, now, existing_emp["id"]))
        else:
            emp_uuid = str(uuid.uuid4())
            avora_cur.execute("""
                INSERT INTO employees (id, user_id, employee_code, first_name, last_name, email, phone, department_id, designation, is_active, created_at, updated_at)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s);
            """, (emp_uuid, user_uuid, emp_code, first_name, last_name, email, phone, target_dept, designation, is_active, now, now))

        synced_count += 1

    avora_conn.commit()
    print(f"\n[SUCCESS] Successfully synced {synced_count} staff accounts into Avora users & employees!")

    # Verify counts in Avora
    avora_cur.execute("SELECT COUNT(*) AS total_users FROM users;")
    total_u = avora_cur.fetchone()["total_users"]
    avora_cur.execute("SELECT COUNT(*) AS total_emps FROM employees;")
    total_e = avora_cur.fetchone()["total_emps"]
    print(f"[Avora Database Verification] Total users: {total_u}, Total employees: {total_e}")

    dts_cur.close()
    dts_conn.close()
    avora_cur.close()
    avora_conn.close()

if __name__ == "__main__":
    sync_users()
