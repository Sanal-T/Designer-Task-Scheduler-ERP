# Strict Adjacent Top-Tier Forwarding Specification

**Status:** ✅ **ACTIVE & ENFORCED**  
**Component:** [`client/src/components/SupervisorForwardModal.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/SupervisorForwardModal.jsx)  

---

## 1. Core Rule & Architectural Principle
> **Rule:** No employee, lead, or supervisor is permitted to forward or escalate a work report to higher management without selecting their **immediate adjacent top tier**. Bypassing or skipping intermediate supervisory tiers (such as jumping over a Project Head or General Manager) is strictly disallowed.

---

## 2. Enforced Forwarding Routes Across Organizational Hierarchy

| Tier Level | Role / Employee | Immediate Adjacent Top Tier (Allowed Forward Target) | Prohibited Destinations (Removed) |
| :--- | :--- | :--- | :--- |
| **Tier 1 (Subordinates)** | **Subordinate Sign Technicians** *(Nav Raj, Pappu, Rahul, Raj Kumar, Raju)* | Lead Sign Technicians *(Joshy, Devadas, Akash, Ratheesh)*, Sukanto Mishal *(CNC)*, or Shinod N T *(Head)* | Cannot report directly to GM or MD |
| **Tier 1 (Subordinates)** | **Anandhu Sunil** *(CNC Operator)* | **Sukanto Mishal** *(CNC Operator / Production Lead)* | Cannot report directly to Project Head, GM, or MD |
| **Tier 1 (Subordinates)** | **Welders** *(19 Fabrication & Site Welders)* | **Sunil Aliyar** *(Production Lead)* or **Vijesh A V** *(Site Supervisor)* | Cannot bypass leads to Fabrication Manager or MD |
| **Tier 1 (Subordinates)** | **Ratheesh P R & Arun P Madhu** | **Shinod N T** *(Signage Project Head)* | Cannot bypass Project Head to GM or MD |
| **Tier 2 (Leads)** | **Lead Sign Technicians** *(Joshy Vasu, Devadas E K, Akash Rana, Ratheesh K S)* | **Sukanto Mishal** *(CNC Lead)* or **Shinod N T** *(Signage Project Head)* | ❌ **General Manager (Anish Kumar) removed**; cannot skip adjacent top tier |
| **Tier 2 (Leads)** | **Sukanto Mishal** *(CNC Lead)* | **Shinod N T** *(Signage Project Head)* strictly | ❌ **General Manager (Anish Kumar) removed**; cannot skip adjacent top tier |
| **Tier 2 (Leads)** | **Sunil Aliyar & Vijesh A V** *(Welding Leads)* | **Remanan N N** *(Fabrication Manager)* strictly | Cannot skip to Project Head, GM, or MD |
| **Tier 3 (Supervisors)** | **Remanan N N** *(Fabrication Manager)* | **Pratheesh K S** *(Interior & Exterior Project Head)* strictly | Cannot skip to GM or MD |
| **Tier 3 (Supervisors)** | **George Thomas** *(Senior Interior Designer)* | **Pratheesh K S** *(Interior & Exterior Project Head)* strictly | Cannot skip to GM or MD |
| **Tier 4 (Project Heads)** | **Shinod N T** *(Signage Head)* & **Pratheesh K S** *(Interior Head)* | **Anish Kumar** *(General Manager)* strictly *(except Ajeesh fleet report per frozen spec)* | ❌ **Managing Director (Manoj P M) removed**; cannot bypass General Manager |
| **Tier 5 (GM)** | **Anish Kumar** *(General Manager)* | **Manoj P M** *(Managing Director)* strictly | Direct apex escalation |

---

## 3. End-to-End Exemplar Routing Chains

### A. Anandhu Sunil Report Flow:
1. **Anandhu Sunil** submits report ➔ Direct recipient: **Sukanto Mishal**
2. **Sukanto Mishal** opens forward modal ➔ Only adjacent top tier: **Shinod N T** *(Project Head)*
3. **Shinod N T** opens forward modal ➔ Only adjacent top tier: **Anish Kumar** *(General Manager)*
4. **Anish Kumar** opens forward modal ➔ Apex tier: **Manoj P M** *(Managing Director)*

### B. Ratheesh P R & Arun P Madhu Report Flow:
1. **Ratheesh P R / Arun P Madhu** submit report ➔ Direct recipient: **Shinod N T** *(Project Head)*
2. **Shinod N T** opens forward modal ➔ Only adjacent top tier: **Anish Kumar** *(General Manager)*
3. **Anish Kumar** opens forward modal ➔ Apex tier: **Manoj P M** *(Managing Director)*

---

## 4. Preservation of Frozen Profiles
- All 32 locked and frozen profiles remain untouched and preserved with zero regression.
