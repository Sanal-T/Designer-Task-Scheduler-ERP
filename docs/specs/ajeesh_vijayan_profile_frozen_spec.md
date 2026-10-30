# Profile Frozen Specification: Ajeesh Vijayan

**Profile Status:** 🔒 **LOCKED & FROZEN**  
**User:** Ajeesh Vijayan  
**ID:** `34`  
**Role:** `management`  
**Specialization:** `Purchase & Fleet Manager`  
**Department:** `Purchase & Sourcing` / `Fleet & Logistics`  

---

## 1. Subordinates & Inflow of Reports
Ajeesh Vijayan directly oversees and receives daily work reports from the following 5 team members:
1. **Sreeja** (`id: 88`, Assistant Purchase Manager)
2. **Ashik** (`id: 41`, Driver - Fleet & Logistics)
3. **Rahul Das** (`id: 59`, Senior Fleet & Logistics Officer / Driver)
4. **Mahin KJ** (`id: 63`, Driver - Fleet & Logistics)
5. **Stephin Pious** (`id: 77`, Driver - Fleet & Logistics)

- When Sreeja or the Drivers submit daily work reports via `WorkReportModal`, **Ajeesh Vijayan** is preselected as their direct supervisor, with optional checkboxes available for **Sreelakshmi R** and **Neethu Vijayan**.
- All reports submitted by Sreeja and the 4 drivers appear directly in Ajeesh Vijayan's **Work Reports** ledger on his dashboard (`/sourcing/reports`) under the `Team Reports (Drivers & Sreeja)` tab.
- Ajeesh Vijayan can review, mark reviewed/approved, or forward their reports.

---

## 2. Ajeesh Vijayan's Forwarding Routing Options
When Ajeesh Vijayan reviews a report submitted by his subordinates (drivers or Sreeja) and clicks **Forward**:
- **Forward Destination Options (5 Options)**:
  1. **Pratheesh K S** (`id: 21`, Interior & Exterior Project Head)
  2. **Shinod N T** (`id: 33`, Signage Project Head)
  3. **Anish Kumar** (`id: 25`, General Manager)
  4. **Sreelakshmi R** (`id: 16`, Front Office Manager 1 - Front Office Operations)
  5. **Neethu Vijayan** (`id: 17`, Front Office Manager 2 - Front Office Operations)
- **Managing Director (Manoj P M) is excluded** from Ajeesh's forwarding destination options. Ajeesh escalates through the Project Heads, GM, or Front Office Managers.
- Forward modal rendered cleanly inside `AnimatedModal` with single unified card styling.

---

## 3. Escalation / Forwarding to Managing Director
- When any of the three direct managers (**Pratheesh K S**, **Shinod N T**, or **Anish Kumar**) receive and review reports forwarded from Ajeesh Vijayan:
  - **They** are empowered to forward the report directly to **Manoj P M** (`id: 19`, Managing Director).
  - The MD receives the forwarded report in his MD Daily Work Reports Ledger (`/management/reports` & MD dashboard).

---

## 4. UI Access & Navigation Scope
1. **Reporting System Access**:
   - **Work Reports** tab in Sourcing & Fleet navigation bar (`/sourcing/reports`).
   - **+ Give Work Report** button in Sourcing & Fleet top actions toolbar.
   - **Work Reports** summary card in top metrics grid.
   - Forwarding modal correctly restricted to the 5 designated destination options.
2. **Restricted Sections (Preserved)**:
   - Management Section and Users Section remain hidden from Ajeesh's navigation.
   - Schedule/Calendar view remains focused on Ajeesh, Sreeja, and the 4 Drivers.

---

## 5. All Active Frozen Profiles Status (12 Profiles Locked)
- 🔒 **Manoj P M** (`id: 19`, Managing Director)
- 🔒 **Abhishek Shaji** (`id: 7`, Signage Designer)
- 🔒 **Ajith Reghunath** (`id: 6`, Signage Designer)
- 🔒 **Niranjan Bose** (`id: 9`, Signage Designer)
- 🔒 **Sona Francis** (`id: 11`, Signage Designer)
- 🔒 **Akhil P Kumar** (`id: 8`, Senior Signage Designer)
- 🔒 **Shahana Jabbar** (`id: 10`, Senior Signage Designer)
- 🔒 **Deepthy K C** (`id: 12`, Interior & Exterior Designer)
- 🔒 **Gokul K** (`id: 14`, Interior & Exterior Designer)
- 🔒 **Sineesh Sasi** (`id: 15`, Interior & Exterior Designer)
- 🔒 **George Thomas** (`id: 13`, Senior Interior & Exterior Designer)
- 🔒 **Ajeesh Vijayan** (`id: 34`, Purchase & Fleet Manager)
