# Sunil Aliyar & Vijesh A V Reporting & Forwarding Specification

**Status:** ✅ **ACTIVE & ENFORCED**  
**Users:**
- **Sunil Aliyar** (`id: 85`, Welder / Production Lead)
- **Vijesh A V** (`id: 81`, Site Supervisor)  
**Department:** `Fabrication & Welding`  

---

## 1. Direct Reporting Configuration
When **Sunil Aliyar** or **Vijesh A V** submits daily work reports ([`WorkReportModal.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/WorkReportModal.jsx)):
- **Direct Reporting Authority (Checked by Default):**
  - **Remanan N N** (`id: 71`, Fabrication Manager)
- **Front Office Optional Recipients (Unchecked by Default):**
  - **Sreelakshmi R** (`id: 16`, Front Office Manager 1)
  - **Neethu Vijayan** (`id: 17`, Front Office Manager 2)
- **Subordinate Welder Inflow (Preserved):**
  - The 19 subordinate welders continue to report directly to **Sunil Aliyar** and **Vijesh A V** (`DEFAULT_FABRICATION_WELDING_RECIPIENTS`).

---

## 2. Multi-Tier Escalation & Forwarding Flow
```mermaid
flowchart LR
    A["Sunil Aliyar & Vijesh A V\n(Welder / Site Supervisor Leads)"] -->|"Direct Report"| B["Remanan N N\n(Fabrication Manager)"]
    B -->|"Forward"| C["Pratheesh K S\n(Project Head)"]
    C -->|"Forward"| D["Anish Kumar\n(General Manager)"]
    D -->|"Forward"| E["Manoj P M\n(Managing Director)"]
```

1. **Step 1 (Submission):**
   - Sunil Aliyar & Vijesh A V submit daily work reports directly to **Remanan N N** (`id: 71`, Fabrication Manager).
2. **Step 2 (Forwarding to Project Head):**
   - Remanan N N reviews the report.
   - His adjacent top tier in [`SupervisorForwardModal.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/SupervisorForwardModal.jsx) is strictly **Pratheesh K S** (`id: 21`, Interior & Exterior Project Head).
3. **Step 3 (Forwarding to GM):**
   - Pratheesh K S reviews the report.
   - His adjacent top tier in [`SupervisorForwardModal.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/SupervisorForwardModal.jsx) is strictly **Anish Kumar** (`id: 25`, General Manager).
4. **Step 4 (Forwarding to MD):**
   - Anish Kumar reviews the report.
   - His adjacent top tier in [`SupervisorForwardModal.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/SupervisorForwardModal.jsx) is **Manoj P M** (`id: 19`, Managing Director).
5. **Official Profile & Hierarchy:**
   - Both Sunil Aliyar and Vijesh A V resolve to **Remanan N N (Fabrication Manager)** in [`server/routes/employeeProfiles.js`](file:///d:/Designers%20Task%20Scheduler/server/routes/employeeProfiles.js) and [`companyHierarchy.js`](file:///d:/Designers%20Task%20Scheduler/client/src/utils/companyHierarchy.js).
