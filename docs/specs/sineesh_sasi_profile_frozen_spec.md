# Profile Frozen Specification: Sineesh Sasi

**Profile Status:** 🔒 **LOCKED & FROZEN**  
**User:** Sineesh Sasi  
**ID:** `15`  
**Role:** `designer`  
**Specialization:** `Interior & Exterior Designer`  
**Department:** `Interior & Exterior`

---

## 1. Reporting System Specification
- **Direct Reporting Authority**: **George Thomas** (`id: 13`, Senior Interior & Exterior Designer).
- **Sequential Forwarding Route**:
  1. **Direct Report** ➔ **George Thomas** (Senior Interior & Exterior Designer)
  2. If George Thomas forwards ➔ **Pratheesh K S** (Interior & Exterior Project Head)
  3. If Pratheesh K S forwards ➔ **Anish Kumar** (General Manager)
  4. If Anish Kumar forwards ➔ **Manoj P M** (Managing Director)
- **Work Report Submissions**:
  - In [`WorkReportModal.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/WorkReportModal.jsx), George Thomas is automatically set as the default direct recipient (`allocated_by_id = 13`, `current_reviewer_id = 13`).
  - No decorative chain banner displayed per explicit request.

---

## 2. All Active Frozen Profiles Status
- ✅ **Manoj P M** (`id: 19`, Managing Director)
- ✅ **Abhishek Shaji** (`id: 7`, Signage Designer)
- ✅ **Ajith Reghunath** (`id: 6`, Signage Designer)
- ✅ **Niranjan Bose** (`id: 9`, Signage Designer)
- ✅ **Sona Francis** (`id: 11`, Signage Designer)
- ✅ **Akhil P Kumar** (`id: 8`, Senior Signage Designer)
- ✅ **Shahana Jabbar** (`id: 10`, Senior Signage Designer)
- ✅ **Deepthy K C** (`id: 12`, Interior & Exterior Designer)
- ✅ **Gokul K** (`id: 14`, Interior & Exterior Designer)
- ✅ **Sineesh Sasi** (`id: 15`, Interior & Exterior Designer)
- ✅ **George Thomas** (`id: 13`, Senior Interior & Exterior Designer)
