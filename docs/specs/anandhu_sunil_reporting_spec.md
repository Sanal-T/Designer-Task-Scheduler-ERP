# Anandhu Sunil Reporting Flow Specification

## Overview
Defines the multi-tier reporting and escalation chain for **Anandhu Sunil** (`id: 39`, CNC Operator):
- **Direct Reporting**: **Sukanto Mishal** (`id: 75`, CNC Operator / Lead)
- **Tier 1 Escalation**: **Shinod N T** (`id: 33`, Signage Project Head)
- **Tier 2 Escalation**: **Anish Kumar** (`id: 25`, General Manager)
- **Apex Final Escalation**: **Manoj P M** (`id: 19`, Managing Director)

---

## 1. Direct Work Report Submission ([`WorkReportModal.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/WorkReportModal.jsx))
When **Anandhu Sunil** opens **"Give Work Report"**:
- **Default Eligible Recipients**:
  - **Sukanto Mishal** (`id: 75`, CNC Operator) — **Checked by default**
  - **Sreelakshmi R** (`id: 16`, Front Office Manager 1) — Present, **unchecked by default**
  - **Neethu Vijayan** (`id: 17`, Front Office Manager 2) — Present, **unchecked by default**

---

## 2. Supervisor Review & Escalation Chain ([`SupervisorForwardModal.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/SupervisorForwardModal.jsx))
1. **Tier 1 — Sukanto Mishal**:
   - Receives Anandhu Sunil's work reports directly in his workstation review roster.
   - Forwards to **Shinod N T** (Signage Project Head).
2. **Tier 2 — Shinod N T**:
   - Reviews reports forwarded from Sukanto.
   - Forwards to **Anish Kumar** (General Manager). Direct bypass to MD is restricted on these reports.
3. **Tier 3 — Anish Kumar**:
   - General Manager reviews the escalated report.
   - Forwards to **Manoj P M** (Managing Director).
4. **Tier 4 — Manoj P M**:
   - Managing Director reviews for final apex sign-off.

---

## 3. Backend Query Support ([`server/routes/workReports.js`](file:///d:/Designers%20Task%20Scheduler/server/routes/workReports.js#L265))
- In Sukanto Mishal's report query:
  - Added user ID `39` (Anandhu Sunil) and department check `%cnc%` to guarantee delivery into Sukanto's review queue.

---

## 4. Frozen Profiles Intact
All 32 frozen profiles (Manoj P M, Ajith Ravi, Ajeesh Vijayan, George Thomas, Akhil, Shahana, Abhishek, Ajith Reghunath, Niranjan, Sona, Deepthy, Gokul, Sineesh, and the 19 Welders) remain 100% frozen and untouched.
