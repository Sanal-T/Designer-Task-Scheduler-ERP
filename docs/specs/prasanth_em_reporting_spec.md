# Prasanth E M Profile & Reporting Specification

**Status:** ✅ **ACTIVE & ENFORCED**  
**User:** Prasanth E M  
**ID:** `58`  
**Role:** `employee`  
**Specialization:** `Site Supervisor`  
**Department:** `Site Operations` / `Interior & Exterior`  

---

## 1. Direct Reporting Configuration
When **Prasanth E M** submits daily work reports ([`WorkReportModal.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/WorkReportModal.jsx)):
- **Direct Reporting Authority (Checked by Default):**
  - **Pratheesh K S** (`id: 21`, Project Head - Interior & Exterior)
- **Front Office Optional Recipients (Unchecked by Default):**
  - **Sreelakshmi R** (`id: 16`, Front Office Manager 1)
  - **Neethu Vijayan** (`id: 17`, Front Office Manager 2)
- **Excluded Non-Adjacent Recipients:**
  - ❌ Shinod N T, Shahana Jabbar, Akhil P Kumar removed completely from Prasanth E M's direct reporting list.

---

## 2. Multi-Tier Escalation & Forwarding Flow
```mermaid
flowchart LR
    A["Prasanth E M\n(Site Supervisor)"] -->|"Direct Report"| B["Pratheesh K S\n(Project Head)"]
    B -->|"Forward"| C["Anish Kumar\n(General Manager)"]
    C -->|"Forward"| D["Manoj P M\n(Managing Director)"]
```

1. **Step 1 (Submission):**
   - Prasanth E M submits daily work report directly to **Pratheesh K S** (`id: 21`, Project Head).
2. **Step 2 (Forwarding to GM):**
   - Pratheesh K S reviews the report.
   - His adjacent top tier in [`SupervisorForwardModal.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/SupervisorForwardModal.jsx) is **Anish Kumar** (`id: 25`, General Manager).
3. **Step 3 (Forwarding to MD):**
   - Anish Kumar reviews the report.
   - His adjacent top tier in [`SupervisorForwardModal.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/SupervisorForwardModal.jsx) is **Manoj P M** (`id: 19`, Managing Director).
4. **Official Profile Resolver:**
   - Prasanth E M's reporting manager in [`server/routes/employeeProfiles.js`](file:///d:/Designers%20Task%20Scheduler/server/routes/employeeProfiles.js) and [`companyHierarchy.js`](file:///d:/Designers%20Task%20Scheduler/client/src/utils/companyHierarchy.js) resolves dynamically to **Pratheesh K S (Project Head - Interior & Exterior)**.
