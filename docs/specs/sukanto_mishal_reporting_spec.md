# Sukanto Mishal Profile Reporting Specification

**Status:** ✅ **ACTIVE & ENFORCED**  
**User:** Sukanto Mishal  
**ID:** `75`  
**Role:** `employee` / Production Lead  
**Specialization:** `CNC Operator`  
**Department:** `CNC & Machine Operations` / `Signage Production`  

---

## 1. Direct Reporting Configuration
When **Sukanto Mishal** submits daily work reports (`WorkReportModal`):
- **Direct Reporting Authority (Checked by Default):**
  - **Shinod N T** (`id: 33`, Signage Project Head)
- **Front Office Optional Recipient (Unchecked by Default):**
  - **Sreelakshmi R** (`id: 16`, Front Office Manager 1)
  - **Neethu Vijayan** (`id: 17`, Front Office Manager 2)
- **Removed Recipients:**
  - ❌ **Akhil P Kumar** (`id: 8`, Senior Signage Designer)
  - ❌ **Shahana Jabbar** (`id: 10`, Senior Signage Designer)

---

## 2. Dynamic Hierarchy & Forwarding Chain
1. **Direct Work Report Inflow:**
   - Anandhu Sunil (`id: 39`) direct reports to **Sukanto Mishal** (`id: 75`).
   - Sign Technicians direct report to Lead Sign Technicians / **Sukanto Mishal** / **Shinod N T**.
2. **Adjacent Top-Tier Escalation / Forwarding:**
   - When Sukanto Mishal forwards any work report up the organizational hierarchy, his destination is strictly his immediate adjacent top tier: **Shinod N T** (Signage Project Head).
   - Sukanto Mishal cannot bypass Shinod N T to forward directly to General Manager (Anish Kumar) or Managing Director (Manoj P M).
3. **Employee Profile Resolver:**
   - Reporting Manager officially mapped to: **Shinod N T (Signage Project Head)**.
