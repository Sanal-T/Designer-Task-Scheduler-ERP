# Profile Frozen Specification: Shahana Jabbar

**Profile Status:** 🔒 **LOCKED & FROZEN**  
**User:** Shahana Jabbar  
**ID:** `10`  
**Role:** `designer`  
**Specialization:** `Senior Signage Designer`  
**Department:** `Signage`

---

## 1. Profile Overview & Access Scope
- **Position**: Senior Signage Designer (`id: 10`) alongside Akhil P Kumar (`id: 8`).
- **Dashboard Interface**: [`DesignerPopup.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/DesignerPopup.jsx) (`isSenior = true`, `isShahana = true`).
- **Senior Delegation & Oversight**: Active Senior Signage Designer privileges, tracking signage department tasks, reports, and team activity.

---

## 2. Work Reports Tab Configuration (`/designer?tab=work-reports`)
1. **Pill / Segment Order**:
   - **`My Reports`** is positioned first and selected by default (`workReportTabFilter = 'personal'`).
   - **`Graphic Designers Reports`** is positioned second (`workReportTabFilter = 'team'`).
   - `All Reports` pill is removed.
2. **Team Reports Scope**:
   - Automatically receives and displays all daily work reports submitted by Graphic Designers under the Signage department:
     - **Ajith Reghunath** (`id: 6`)
     - **Abhishek Shaji** (`id: 7`)
     - **Niranjan Bose** (`id: 9`)
     - **Sona Francis** (`id: 11`)
3. **Action Bar**:
   - `Refresh Reports` button.
   - `+ Give Work Report` button: Allows Shahana to submit direct daily work reports with summary, details, hours spent, status, consumables, and direct recipient selection.
   - **`+ Allocate Work` button is REMOVED** per user instruction.

---

## 3. "Assigned by Me" Scope Restriction (`/designer?tab=assigned`)
- Strictly shows only tasks where `assigned_by_id = 10` or `delegated_by_id = 10` (or `task.assigned_by_name` matches "Shahana Jabbar").
- Does **not** include general department tasks assigned by others.
- Pipeline stage counters (Pending Tasks, Issue Reports, Delivered) and dropdown filter options strictly tally Shahana's assigned tasks.

---

## 4. Preservation Checklist for All Frozen Profiles
- ✅ **Manoj P M** (`id: 19`, Managing Director) - Calendar date picker sync intact & locked.
- ✅ **Abhishek Shaji** (`id: 7`, Signage Designer) - Frozen.
- ✅ **Ajith Reghunath** (`id: 6`, Signage Designer) - Frozen.
- ✅ **Niranjan Bose** (`id: 9`, Signage Designer) - Frozen.
- ✅ **Sona Francis** (`id: 11`, Signage Designer) - Frozen.
- ✅ **Akhil P Kumar** (`id: 8`, Senior Signage Designer) - Frozen.
- ✅ **Shahana Jabbar** (`id: 10`, Senior Signage Designer) - Frozen.
