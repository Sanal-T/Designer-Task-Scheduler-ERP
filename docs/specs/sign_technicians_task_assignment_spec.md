# Lead & Subordinate Sign Technicians Task Allocation & Reporting Flow Spec

## Overview
Defines the two-way relationship between the **4 Lead Sign Technicians** and the **5 Subordinate Sign Technicians**:
1. Leads can allocate/assign tasks to subordinates via the standard **Assign Task** modal ([`TaskModal.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/TaskModal.jsx)).
2. Subordinates can report their work to the 4 Leads, as well as to CNC Operator Sukanto Mishal and Signage Project Head Shinod N T via [`WorkReportModal.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/WorkReportModal.jsx).

---

## 1. Authorized Lead Sign Technicians
- **Joshy Vasu** (`id: 51`)
- **Devadas E K** (`id: 44`)
- **Akash Rana** (`id: 83`)
- **Ratheesh K S** (`id: 65`)

## 2. Subordinate Sign Technicians
1. **Nav Raj Rana** (`id: 54`)
2. **Pappu Kumar Rana** (`id: 57`)
3. **Rahul R Nair** (`id: 60`)
4. **Raj Kumar Rana** (`id: 61`)
5. **Raju Rana** (`id: 64`)

---

## 3. Reporting Flow for Subordinate Sign Technicians
When **Nav Raj Rana**, **Pappu Kumar Rana**, **Rahul R Nair**, **Raj Kumar Rana**, or **Raju Rana** opens the **Submit Work Report** modal:
- **Available Recipients**:
  - **Joshy Vasu** (`id: 51`, Lead Technician)
  - **Devadas E K** (`id: 44`, Lead Technician)
  - **Akash Rana** (`id: 83`, Lead Technician)
  - **Ratheesh K S** (`id: 65`, Lead Technician)
  - **Sukanto Mishal** (`id: 75`, CNC Operator / Direct Reporting)
  - **Shinod N T** (`id: 33`, Signage Project Head)
  - **Sreelakshmi R** (`id: 16`, Front Office Manager 1 - unchecked by default)
  - **Neethu Vijayan** (`id: 17`, Front Office Manager 2 - unchecked by default)
- **Default Checked Recipients**:
  - Joshy Vasu (`51`), Devadas E K (`44`), Akash Rana (`83`), Ratheesh K S (`65`), Sukanto Mishal (`75`), Shinod N T (`33`).
  - Front Office Managers (`16`, `17`) are present but remain **unchecked by default**.

---

## 4. Workstation Review & Forwarding for Leads
- In [`client/src/components/EmployeeWorkstation.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/EmployeeWorkstation.jsx):
  - Joshy Vasu, Devadas E K, Akash Rana, and Ratheesh K S now have the **"Team Reports for Review"** tab enabled.
  - Work reports submitted by the subordinate Sign Technicians appear in real-time in this tab.
  - Leads can review, approve, add remarks, or forward the reports.
- In [`client/src/components/SupervisorForwardModal.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/SupervisorForwardModal.jsx):
  - Leads can forward received reports to:
    1. **Sukanto Mishal** (CNC Operator / Production Lead)
    2. **Shinod N T** (Signage Project Head)
    3. **Anish Kumar** (General Manager)
  - Strict hierarchy respected: Leads cannot bypass to Managing Director (Manoj P M) directly.

---

## 5. Backend Enforcement
- In [`server/routes/workReports.js`](file:///d:/Designers%20Task%20Scheduler/server/routes/workReports.js#L285):
  - Added query handling for `isSignTechLead` (`[51, 44, 83, 65]`) with `includeReceived=true` to automatically pull in reports submitted by `[54, 57, 60, 61, 64]` where they are selected recipients, reviewers, or allocators.

---

## 6. Frozen Profiles Intact
All 32 frozen profiles (Manoj P M, Ajith Ravi, Ajeesh Vijayan, George Thomas, Akhil, Shahana, Abhishek, Ajith Reghunath, Niranjan, Sona, Deepthy, Gokul, Sineesh, and the 19 Welders) remain 100% frozen and untouched.
