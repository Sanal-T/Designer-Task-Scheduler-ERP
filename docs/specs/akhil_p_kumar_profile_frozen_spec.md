# Profile Frozen Specification: Akhil P Kumar

**Profile Status:** 🔒 **LOCKED & FROZEN**  
**User:** Akhil P Kumar  
**ID:** `8`  
**Role:** `designer`  
**Specialization:** `Senior Signage Designer`  
**Department:** `Signage`

---

## 1. Task Assignment Restrictions
- In the **Assign Task** modal ([`TaskModal.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/TaskModal.jsx)), Akhil P Kumar can **only** assign tasks to himself and the designer employees in his department:
  1. **Akhil P Kumar** (`id: 8`, Self)
  2. **Ajith Reghunath** (`id: 6`, Signage Designer)
  3. **Abhishek Shaji** (`id: 7`, Signage Designer)
  4. **Niranjan Bose** (`id: 9`, Signage Designer)
  5. **Shahana Jabbar** (`id: 10`, Senior Signage Designer)
  6. **Sona Francis** (`id: 11`, Signage Designer)
- Department filter tabs are hidden for him; search only queries these 6 signage designers.
- Pre-submission validation strictly enforces `allowedAkhilIds = [6, 7, 8, 9, 10, 11]`.

---

## 2. "Assigned by Me" Scope Restriction (`/designer?tab=assigned`)
- Strictly limited to tasks where `assigned_by_id = 8` or `delegated_by_id = 8` (or assigner matches "Akhil P Kumar").
- Excludes general department tasks assigned by others.
- All pipeline ribbons, metric badges, and dropdown filter counters strictly reflect only tasks assigned by Akhil P Kumar.

---

## 3. Work Reports Tab Configuration (`/designer?tab=work-reports`)
1. **Pill / Segment Order**:
   - **`My Reports`** is positioned first and selected by default (`workReportTabFilter = 'personal'`).
   - **`Graphic Designers Reports`** is positioned second (`workReportTabFilter = 'team'`).
   - `All Reports` pill is removed.
2. **Team Reports Scope**:
   - Shows daily work reports submitted by Graphic Designers under the Signage department:
     - Ajith Reghunath (`id: 6`)
     - Abhishek Shaji (`id: 7`)
     - Niranjan Bose (`id: 9`)
     - Sona Francis (`id: 11`)
3. **Action Bar**:
   - `Refresh Reports` button.
   - `+ Give Work Report` button: Allows Akhil to submit direct daily work reports.
   - **`+ Allocate Work` button is REMOVED** per user instruction.

---

## 4. Preservation Checklist for All Frozen Profiles
- ✅ **Manoj P M** (`id: 19`, Managing Director) - Calendar date sync intact & locked.
- ✅ **Abhishek Shaji** (`id: 7`, Signage Designer) - Frozen.
- ✅ **Ajith Reghunath** (`id: 6`, Signage Designer) - Frozen.
- ✅ **Niranjan Bose** (`id: 9`, Signage Designer) - Frozen.
- ✅ **Sona Francis** (`id: 11`, Signage Designer) - Frozen.
- ✅ **Akhil P Kumar** (`id: 8`, Senior Signage Designer) - Frozen.
- ✅ **Shahana Jabbar** (`id: 10`, Senior Signage Designer) - Frozen.
