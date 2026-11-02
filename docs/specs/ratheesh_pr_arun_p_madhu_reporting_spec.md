# Ratheesh P R & Arun P Madhu Reporting Flow Specification

## Overview
Configures the exact reporting and escalation route for **Ratheesh P R** (`id: 66`, Signage Welder) and **Arun P Madhu** (`id: 40`, Operations Staff):
- **Direct Reporting**: **Shinod N T** (Signage Project Head)
- **First Escalation**: **Anish Kumar** (General Manager)
- **Apex Final Escalation**: **Manoj P M** (Managing Director)

---

## 1. Direct Submission ([`WorkReportModal.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/WorkReportModal.jsx))
When **Ratheesh P R** or **Arun P Madhu** opens **"Give Work Report"**:
- **Default Eligible Recipients**:
  - **Shinod N T** (`id: 33`, Signage Project Head) — **Checked by default**
  - **Sreelakshmi R** (`id: 16`, Front Office Manager 1) — Present, **unchecked by default**
  - **Neethu Vijayan** (`id: 17`, Front Office Manager 2) — Present, **unchecked by default**
- Excluded from generic welding/fabrication tier (Sunil Aliyar & Vijesh A V) so reports route exclusively to Shinod N T.

---

## 2. Supervisor Review & Forwarding ([`SupervisorForwardModal.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/SupervisorForwardModal.jsx))
1. **Tier 1 (Shinod N T)**:
   - Receives daily work reports from Ratheesh P R & Arun P Madhu in real-time.
   - For reports from Ratheesh P R or Arun P Madhu, Shinod forwards to **Anish Kumar** (General Manager).
   - Direct bypass to Managing Director is restricted, ensuring proper escalation through GM.
2. **Tier 2 (Anish Kumar)**:
   - General Manager reviews the escalated report.
   - Forwards to **Manoj P M** (Managing Director) with management notes.
3. **Tier 3 (Manoj P M)**:
   - Managing Director reviews final escalated report for executive sign-off.

---

## 3. Backend Query Support ([`server/routes/workReports.js`](file:///d:/Designers%20Task%20Scheduler/server/routes/workReports.js#L140))
- In Shinod N T's review query:
  - Added explicit user IDs `IN (40, 66)` to ensure work reports from Ratheesh P R and Arun P Madhu are delivered directly into Shinod's review roster.
