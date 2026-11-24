import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
import os

def set_cell_background(cell, hex_color):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_color}"/>')
    tcPr.append(shd)

def set_cell_margins(cell, top=120, bottom=120, left=150, right=150):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement('w:tcMar')
    for m, val in [('top', top), ('bottom', bottom), ('left', left), ('right', right)]:
        node = OxmlElement(f'w:{m}')
        node.set(qn('w:w'), str(val))
        node.set(qn('w:type'), 'dxa')
        tcMar.append(node)
    tcPr.append(tcMar)

def create_document():
    doc = docx.Document()

    # Page Margins: 1 inch on all sides
    for section in doc.sections:
        section.top_margin = Inches(1.0)
        section.bottom_margin = Inches(1.0)
        section.left_margin = Inches(1.0)
        section.right_margin = Inches(1.0)

    # Color Palette
    COLOR_PRIMARY = RGBColor(15, 23, 42)      # Slate 900
    COLOR_SECONDARY = RGBColor(71, 85, 105)   # Slate 600
    COLOR_ACCENT = RGBColor(217, 119, 6)      # Amber 600
    COLOR_MUTED = RGBColor(148, 163, 184)    # Slate 400

    # Document Title Block
    p_badge = doc.add_paragraph()
    p_badge.alignment = WD_ALIGN_PARAGRAPH.LEFT
    run_badge = p_badge.add_run("INTER EXT WORKFLOW ERP  •  TECHNICAL SPECIFICATION")
    run_badge.font.name = "Segoe UI"
    run_badge.font.size = Pt(9.5)
    run_badge.font.bold = True
    run_badge.font.color.rgb = COLOR_ACCENT

    p_title = doc.add_paragraph()
    run_title = p_title.add_run("Designers Task Scheduler & Workflow Hub")
    run_title.font.name = "Segoe UI"
    run_title.font.size = Pt(24)
    run_title.font.bold = True
    run_title.font.color.rgb = COLOR_PRIMARY
    p_title.paragraph_format.space_after = Pt(4)

    p_sub = doc.add_paragraph()
    run_sub = p_sub.add_run("Complete System Architecture, Functional Specification & Operational Workflow Guide")
    run_sub.font.name = "Segoe UI"
    run_sub.font.size = Pt(13)
    run_sub.font.color.rgb = COLOR_SECONDARY
    p_sub.paragraph_format.space_after = Pt(16)

    # Meta Table
    meta_table = doc.add_table(rows=2, cols=4)
    meta_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    meta_data = [
        [("System Version", "v1.0.0 Production"), ("Date", "November 19, 2026"), ("Database", "SQLite 3 (Local Embedded)"), ("Backend Runtime", "Node.js / Express")],
        [("Frontend Stack", "React 18 + Vite + Tailwind"), ("Port", "5050 (LAN Accessible)"), ("Host OS", "Windows 10/11 Pro"), ("Boot Trigger", "Windows Task Scheduler")]
    ]
    for r_idx, row in enumerate(meta_data):
        for c_idx, (label, val) in enumerate(row):
            cell = meta_table.cell(r_idx, c_idx)
            set_cell_background(cell, "F8FAFC")
            set_cell_margins(cell, 100, 100, 120, 120)
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            r1 = p.add_run(label.upper() + "\n")
            r1.font.name = "Segoe UI"
            r1.font.size = Pt(7.5)
            r1.font.bold = True
            r1.font.color.rgb = COLOR_MUTED
            r2 = p.add_run(val)
            r2.font.name = "Segoe UI"
            r2.font.size = Pt(9.5)
            r2.font.bold = True
            r2.font.color.rgb = COLOR_PRIMARY

    doc.add_paragraph().paragraph_format.space_after = Pt(12)

    # Helper function for Section Headings
    def add_heading_1(text):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(18)
        p.paragraph_format.space_after = Pt(8)
        run = p.add_run(text)
        run.font.name = "Segoe UI"
        run.font.size = Pt(15)
        run.font.bold = True
        run.font.color.rgb = COLOR_PRIMARY
        return p

    def add_heading_2(text):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(12)
        p.paragraph_format.space_after = Pt(4)
        run = p.add_run(text)
        run.font.name = "Segoe UI"
        run.font.size = Pt(12)
        run.font.bold = True
        run.font.color.rgb = COLOR_SECONDARY
        return p

    def add_body(text, bold_prefix=None):
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(6)
        p.paragraph_format.line_spacing = 1.15
        if bold_prefix:
            r_bold = p.add_run(bold_prefix)
            r_bold.font.name = "Segoe UI"
            r_bold.font.size = Pt(10)
            r_bold.font.bold = True
            r_bold.font.color.rgb = COLOR_PRIMARY
        r_text = p.add_run(text)
        r_text.font.name = "Segoe UI"
        r_text.font.size = Pt(10)
        r_text.font.color.rgb = COLOR_PRIMARY
        return p

    def add_bullet(text, bold_prefix=None):
        p = doc.add_paragraph(style='List Bullet')
        p.paragraph_format.space_after = Pt(3)
        p.paragraph_format.line_spacing = 1.15
        if bold_prefix:
            r_bold = p.add_run(bold_prefix)
            r_bold.font.name = "Segoe UI"
            r_bold.font.size = Pt(10)
            r_bold.font.bold = True
            r_bold.font.color.rgb = COLOR_PRIMARY
        r_text = p.add_run(text)
        r_text.font.name = "Segoe UI"
        r_text.font.size = Pt(10)
        r_text.font.color.rgb = COLOR_PRIMARY
        return p

    # -------------------------------------------------------------
    # 1. Executive Summary
    # -------------------------------------------------------------
    add_heading_1("1. Executive Summary & Purpose")
    add_body(
        "Designers Task Scheduler & Workflow Hub is an enterprise operational workflow and production ERP system developed specifically for Inter Ext—a multi-disciplinary commercial signage, interior fit-out, and exterior architectural firm."
    )
    add_body(
        "In a modern manufacturing and design environment, delays occur when client intake, cost estimation, designer workload, raw material sourcing, and post-installation quality tickets operate in silos. This platform provides a centralized, interconnected hub where every team member—from the Managing Director down to specialized designers, drivers, and accountants—collaborates on real-time live data."
    )

    # -------------------------------------------------------------
    # 2. End-to-End Workflow
    # -------------------------------------------------------------
    add_heading_1("2. End-to-End Operational Lifecycle")
    add_body(
        "The system digitizes and orchestrates the complete production lifecycle from first customer contact to after-sales resolution:"
    )

    add_bullet(" Client enquiries arriving via phone, WhatsApp, walk-in, or executive leads are recorded in the Enquiries Register. Leads are categorized into Signage, Interior, or Exterior divisions.", "Step 1 - Client Enquiry Intake:")
    add_bullet(" With one click from the Enquiry row, staff transition into the connected Quotation & Estimation Engine to calculate material consumption, fabrication hours, and commercial pricing.", "Step 2 - Estimation & Costing:")
    add_bullet(" Upon client approval and advance payment, the enquiry transitions to 'Work Confirmed', creating official production job cards.", "Step 3 - Work Order Confirmation:")
    add_bullet(" Front Office and HR Managers assign deliverables to specialized designers (Signage 2D/3D, CNC routing, Interior 3D, Exterior ACP cladding) based on real-time roster availability.", "Step 4 - Task Dispatch & Roster Allocation:")
    add_bullet(" Designers open their Workstation, launch their tasks, and utilize the built-in precision stopwatch to log active productive seconds, pause intervals, and lunch/tea breaks.", "Step 5 - Designer Workstation & Live Timing:")
    add_bullet(" Material demands and site inspection trips trigger allocations in the Sourcing & Fleet module, dispatching drivers and logging odometer readings and fuel expenditures.", "Step 6 - Material Procurement & Fleet Dispatch:")
    add_bullet(" Upon completion, all logged durations are automatically compiled into the Daily Work Completion Report and Director Timesheet Ledger.", "Step 7 - Delivery & Timesheet Auditing:")
    add_bullet(" Any post-installation defect or client warranty feedback is logged in the Complaints Register, tracking resolution deadlines and delay penalties.", "Step 8 - After-Sales Service & Complaints:")

    # -------------------------------------------------------------
    # 3. Core Functional Modules
    # -------------------------------------------------------------
    add_heading_1("3. Core Functional Modules Breakdown")

    add_heading_2("Module 1: Enquiries Register & Intake Pipeline (/enquiries)")
    add_bullet(" Full spreadsheet mode mimicking Google Sheets/Excel with inline cell editing and immediate database auto-save.", "Interactive Spreadsheet Grid:")
    add_bullet(" Multi-division filtering across Signage, Interior, and Exterior teams with real-time KPI counter cards.", "Division Segmentation:")
    add_bullet(" Integrated action buttons on every row to directly open quotation estimators, generate job cards, schedule site visits, or push design tasks.", "Connected ERP Actions:")
    add_bullet(" One-click instant export of all filtered enquiries into native formatted Excel (.xlsx).", "Automated Excel Export:")

    add_heading_2("Module 2: Designer Roster & Task Dispatch Dashboard (/dashboard)")
    add_bullet(" Live visual cards displaying every designer's active task, workload capacity, and status (Working, Idle, or On Leave).", "Visual Designer Roster:")
    add_bullet(" Real-time countdown clocks identifying tasks nearing deadlines (< 2.5h Left).", "Deadline Watch:")
    add_bullet(" Refined alert carousel highlighting delayed dispatches with a one-click 'Audit All Overdue Works' modal.", "Operational Overdue Carousel:")
    add_bullet(" Capability for managers to push high-priority emergency tasks directly to a designer's screen with instant visual alerts.", "Mid-Day Emergency Task Push:")
    add_bullet(" Formal handover system where designers can request task transfers to colleagues, subject to managerial approval with complete audit trails.", "Work Transfer Engine:")

    add_heading_2("Module 3: Designer Workstation & Live Stopwatch (/designer)")
    add_bullet(" Designers access a distraction-free workstation showing exclusively their assigned tasks for the day.", "Personal Work Queue:")
    add_bullet(" Precision timer engine tracking productive hours down to the second, with pause, resume, and break handling.", "Live Stopwatch Engine:")
    add_bullet(" Visual indicators for mid-day emergency deliverables requiring immediate intervention.", "Emergency Alerts:")

    add_heading_2("Module 4: Executive Reports & Time Tracker Matrix (/director)")
    add_bullet(" Top-level summary cards showing Workers Logged, Tasks Completed, Tasks Pending, and Cumulative Working Hours.", "Daily Time Tracker Report:")
    add_bullet(" High-density, 50-item paginated ledger breaking down every designer's active hours, break intervals, and deliverable status.", "Task Dispatches Matrix Table:")
    add_bullet(" Print-ready, formatted reporting templates for executive auditing.", "Print & PDF Engine:")

    add_heading_2("Module 5: Master Company Schedule & Calendar (/schedule)")
    add_bullet(" Month-view calendar displaying shifts, client meetings, design milestones, and site inspections.", "Interactive Monthly Grid:")
    add_bullet(" Drag any task chip to another date to instantly reschedule deadlines and notify assigned personnel.", "Drag-and-Drop Rescheduling:")
    add_bullet(" Chronological agenda sidebar showing all scheduled items for the selected day.", "Day Agenda Sidebar:")

    add_heading_2("Module 6: Complaints Register & Quality Resolution (/complaints)")
    add_bullet(" Structured repository for logging client complaints, installation flaws, and warranty tickets.", "Service Intake:")
    add_bullet(" Automatic calculation of elapsed days past target resolution deadlines.", "Delay Watchdog:")
    add_bullet(" Separates repairs into free warranty obligations vs. chargeable client damage.", "Warranty vs. Billed Auditing:")
    add_bullet(" Seamlessly links complaints back to the original ERP design task or job card for root-cause accountability.", "Linked Task Traceability:")

    add_heading_2("Module 7: Material Sourcing & Fleet Management (/sourcing)")
    add_bullet(" Assigns company pickup trucks, vans, and cars to certified company drivers.", "Fleet Allocation:")
    add_bullet(" Records odometer readings and diesel/petrol expenditure against daily fuel price benchmarks.", "Fuel & Odometer Logs:")
    add_bullet(" Logs material procurement orders for active fabrication jobs.", "Purchase Orders:")

    add_heading_2("Module 8: Accounts & Finance Hub (/accounts)")
    add_bullet(" Central ledger for client quotation histories, confirmed purchase orders, and payment terms.", "Commercial Ledger:")
    add_bullet(" Dedicated team discussion threads for financial sign-offs and production milestone clearance.", "Internal Channels:")

    # -------------------------------------------------------------
    # 4. Technical Architecture
    # -------------------------------------------------------------
    add_heading_1("4. Technical Architecture & Tech Stack")

    tech_table = doc.add_table(rows=7, cols=3)
    tech_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    headers = ["Layer", "Technology", "Role & Architecture"]
    for c_idx, h in enumerate(headers):
        cell = tech_table.cell(0, c_idx)
        set_cell_background(cell, "0F172A")
        set_cell_margins(cell, 120, 120, 140, 140)
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        r = p.add_run(h)
        r.font.name = "Segoe UI"
        r.font.size = Pt(9)
        r.font.bold = True
        r.font.color.rgb = RGBColor(255, 255, 255)

    tech_rows = [
        ("Frontend Tier", "React 18 + Vite", "High-performance single-page app with instant HMR and client-side routing."),
        ("Design System", "Tailwind CSS", "Custom enterprise design palette (calm dark/light themes, desaturated badges)."),
        ("Backend Runtime", "Node.js + Express", "Modular REST API architecture, prepared statements, and file upload handlers."),
        ("Database Engine", "SQLite 3", "Embedded serverless relational engine (35 tables, 12.28 MB, sub-millisecond local I/O)."),
        ("Process Supervisor", "PM2", "Background process manager with automatic crash restarts and cluster memory monitoring."),
        ("OS Integration", "Windows Task Scheduler", "Boot service registered under NT AUTHORITY\\SYSTEM running at startup without login.")
    ]

    for r_idx, (layer, tech, role) in enumerate(tech_rows, start=1):
        for c_idx, val in enumerate([layer, tech, role]):
            cell = tech_table.cell(r_idx, c_idx)
            set_cell_background(cell, "FFFFFF" if r_idx % 2 == 1 else "F8FAFC")
            set_cell_margins(cell, 100, 100, 120, 120)
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            r = p.add_run(val)
            r.font.name = "Segoe UI"
            r.font.size = Pt(9)
            if c_idx == 0:
                r.font.bold = True
                r.font.color.rgb = COLOR_PRIMARY
            elif c_idx == 1:
                r.font.bold = True
                r.font.color.rgb = COLOR_ACCENT
            else:
                r.font.color.rgb = COLOR_SECONDARY

    doc.add_paragraph().paragraph_format.space_after = Pt(12)

    # -------------------------------------------------------------
    # 5. User Roles & Permission Matrix
    # -------------------------------------------------------------
    add_heading_1("5. User Roles & Access Control Matrix (RBAC)")

    role_table = doc.add_table(rows=6, cols=3)
    role_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    role_headers = ["Role Identifier", "Role Title", "Functional Permissions & Access Scope"]
    for c_idx, h in enumerate(role_headers):
        cell = role_table.cell(0, c_idx)
        set_cell_background(cell, "0F172A")
        set_cell_margins(cell, 120, 120, 140, 140)
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        r = p.add_run(h)
        r.font.name = "Segoe UI"
        r.font.size = Pt(9)
        r.font.bold = True
        r.font.color.rgb = RGBColor(255, 255, 255)

    roles_data = [
        ("director", "Managing Director", "Unrestricted global access: Financial metrics, cumulative work hours, executive audits, and timesheets."),
        ("manager", "Front Office & HR Managers", "Task assignment, roster workload management, calendar scheduling, complaint reviews, and transfer approvals."),
        ("designer", "Specialized Designers", "Personal workstation view, live stopwatch controls (start/pause/stop), transfer requests, and daily report generation."),
        ("accounts", "Accounts & Finance Staff", "Access restricted to /accounts: Client quotations, purchase vouchers, confirmed orders, and billing terms."),
        ("developer", "System Administrator", "Full technical diagnostics, IP security controls, user account provisioning, role management, and undo history.")
    ]

    for r_idx, (r_id, r_title, r_desc) in enumerate(roles_data, start=1):
        for c_idx, val in enumerate([r_id, r_title, r_desc]):
            cell = role_table.cell(r_idx, c_idx)
            set_cell_background(cell, "FFFFFF" if r_idx % 2 == 1 else "F8FAFC")
            set_cell_margins(cell, 100, 100, 120, 120)
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            r = p.add_run(val)
            r.font.name = "Segoe UI"
            r.font.size = Pt(9)
            if c_idx == 0:
                r.font.bold = True
                r.font.color.rgb = COLOR_ACCENT
            elif c_idx == 1:
                r.font.bold = True
                r.font.color.rgb = COLOR_PRIMARY
            else:
                r.font.color.rgb = COLOR_SECONDARY

    doc.add_paragraph().paragraph_format.space_after = Pt(12)

    # -------------------------------------------------------------
    # 6. Built-in Enterprise Engineering Features
    # -------------------------------------------------------------
    add_heading_1("6. Built-in Enterprise Engineering Features")
    add_bullet(" Every critical operation (deleting tasks, reassigning designers, status adjustments, deleting profiles) pushes an inverted rollback action to a persistent stack. Users can undo mistakes anytime across browser refreshes.", "Global Undo / Redo Engine (Ctrl+Z / Ctrl+Y):")
    add_bullet(" Because the SQLite database and Node.js backend reside locally on the host machine, the entire office system continues operating smoothly even during building internet outages.", "100% Local Offline Autonomy:")
    add_bullet(" Registered as a native Windows Scheduled Task under NT AUTHORITY\\SYSTEM with the ONSTART trigger. When the server PC turns on after power failure, the backend launches automatically while sitting at the Windows password screen.", "System Boot Autostart (No Password Required):")
    add_bullet(" Physical file uploads (3D models, CAD drawings, PDFs, photos) are stored in server/uploads (~50 MB) rather than bloating the database, maintaining sub-millisecond query performance.", "Separation of Database vs. Binary Assets:")

    # Footer
    p_footer = doc.add_paragraph()
    p_footer.paragraph_format.space_before = Pt(24)
    r_foot = p_footer.add_run("Inter Ext Workflow ERP  •  Confidential Technical Specification  •  Generated November 19, 2026")
    r_foot.font.name = "Segoe UI"
    r_foot.font.size = Pt(8.5)
    r_foot.font.italic = True
    r_foot.font.color.rgb = COLOR_MUTED

    # Save outputs
    project_doc_path = r"D:\Designers Task Scheduler\Designers_Task_Scheduler_Project_Documentation.docx"
    desktop_doc_path = r"C:\Users\New\OneDrive\Desktop\Designers_Task_Scheduler_Project_Documentation.docx"

    doc.save(project_doc_path)
    print(f"Saved: {project_doc_path}")

    doc.save(desktop_doc_path)
    print(f"Saved: {desktop_doc_path}")

if __name__ == "__main__":
    create_document()
