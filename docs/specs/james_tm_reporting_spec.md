# James T M Profile & Reporting Specification

**Status:** ✅ **ACTIVE & ENFORCED**  
**User:** James TM  
**ID:** `50`  
**Role:** `employee`  
**Specialization:** `Sales Executive`  
**Department:** `Sales & Marketing`  

---

## 1. Direct Reporting Configuration
When **James TM** submits daily work reports ([`WorkReportModal.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/WorkReportModal.jsx)):
- **Direct Reporting Authority (Checked by Default):**
  - **Manu Mahesh** (`id: 27`, Sales & Marketing Manager)
- **Front Office Optional Recipients (Unchecked by Default):**
  - **Sreelakshmi R** (`id: 16`, Front Office Manager 1)
  - **Neethu Vijayan** (`id: 17`, Front Office Manager 2)
- **Excluded Non-Adjacent Recipients:**
  - ❌ Shinod N T, Shahana Jabbar, Akhil P Kumar removed completely from James TM's direct reporting list.

---

## 2. Adjacent Top-Tier Escalation & Forwarding Flow
1. **Direct Work Report Inflow:**
   - James TM submits daily work reports directly to **Manu Mahesh**.
   - Manu Mahesh receives all reports submitted by James TM under the Sales & Marketing department.
2. **Adjacent Top-Tier Escalation:**
   - When **Manu Mahesh** reviews James TM's work reports, his immediate adjacent top tier is **Manoj P M** (`id: 19`, Managing Director).
   - In [`SupervisorForwardModal.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/SupervisorForwardModal.jsx), Manu Mahesh escalates directly to **Manoj P M (Managing Director)**.
3. **Employee Profile Resolver:**
   - James TM's official reporting manager in [`server/routes/employeeProfiles.js`](file:///d:/Designers%20Task%20Scheduler/server/routes/employeeProfiles.js) and [`client/src/utils/companyHierarchy.js`](file:///d:/Designers%20Task%20Scheduler/client/src/utils/companyHierarchy.js) resolves dynamically to **Manu Mahesh (Sales & Marketing Manager)**.
