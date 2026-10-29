# Profile Frozen Specification: Manoj P M (Managing Director / Apex Authority)

**Profile Status:** 🔒 **LOCKED & PERMANENTLY FROZEN**  
**User:** Manoj P M  
**ID:** `19`  
**Role:** `director`  
**Specialization:** `Managing Director`  
**Hierarchy Level:** Apex Authority (Company Top Level)

---

## 1. Locked Hierarchy & Reporting Invariants
1. **Apex Authority — Zero Subordinate Reporting**:
   - Manoj P M is the Managing Director and supreme authority of the entire enterprise.
   - **Manoj P M NEVER submits or gives work reports to anyone.**
   - All "+ Give Work Report", "+ Give Daily Report", or submission modals across all dashboards (Management, Director Dashboard, Sourcing & Fleet, Users, Calendar) are strictly suppressed, hidden, and blocked for Manoj P M (`role === 'director'` or `id === 19`).
   - If any submission modal attempts to mount in `'submit_report'` mode for MD, [`WorkReportModal.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/WorkReportModal.jsx#L61-L67) immediately returns `null` as a fail-safe.

2. **Executive Oversight Only on Sourcing & Fleet (`/sourcing/reports`)**:
   - The toolbar `+ Give Work Report` button and the section header `+ Give Work Report` button are completely removed for Manoj P M.
   - The subtitle strictly reflects executive oversight: *"Oversee reports submitted by drivers, sourcing team & fleet staff."*
   - The `"My Submitted Reports"` sub-tab is completely hidden for Manoj P M; only `"Team Reports (Drivers & Sreeja)"` is visible for executive review and sign-off.
   - Work report submission on `/sourcing/reports` is restricted exclusively to **Ajeesh Vijayan** (`id: 34`).

3. **Persistent Undo/Redo Engine**:
   - Undo/Redo stacks persist to and re-hydrate from `localStorage` (`workflow_erp_undo_stack` and `workflow_erp_redo_stack`) across all browser refreshes and tab reloads.

4. **Directory & Calendar Sync**:
   - Accounts department count on `/users` accurately reflects all 4 accounts employees (Bindhu Jose, Rebeesh K S, Sajitha Manoj, Sino V K).
   - Calendar date selection automatically synchronizes task scheduling deadlines.

---

## 2. Complete Roster of Protected & Frozen Profiles (13 Profiles)
All 13 profiles are strictly protected and cannot have features altered or removed without explicit instructions:
1. 🔒 **Manoj P M** (`id: 19`, Managing Director) — **LOCKED & FROZEN**
2. 🔒 **Ajith Ravi** (`id: 35`, Welder / Fabrication) — **LOCKED & FROZEN**
3. 🔒 **Ajeesh Vijayan** (`id: 34`, Purchase & Fleet Manager) — **LOCKED & FROZEN**
4. 🔒 **George Thomas** (`id: 13`, Senior Interior & Exterior Designer) — **LOCKED & FROZEN**
5. 🔒 **Akhil P Kumar** (`id: 8`, Senior Signage Designer) — **LOCKED & FROZEN**
6. 🔒 **Shahana Jabbar** (`id: 10`, Senior Signage Designer) — **LOCKED & FROZEN**
7. 🔒 **Abhishek Shaji** (`id: 7`, Signage Designer) — **LOCKED & FROZEN**
8. 🔒 **Ajith Reghunath** (`id: 6`, Signage Designer) — **LOCKED & FROZEN**
9. 🔒 **Niranjan Bose** (`id: 9`, Signage Designer) — **LOCKED & FROZEN**
10. 🔒 **Sona Francis** (`id: 11`, Signage Designer) — **LOCKED & FROZEN**
11. 🔒 **Deepthy K C** (`id: 12`, Interior & Exterior Designer) — **LOCKED & FROZEN**
12. 🔒 **Gokul K** (`id: 14`, Interior & Exterior Designer) — **LOCKED & FROZEN**
13. 🔒 **Sineesh Sasi** (`id: 15`, Interior & Exterior Designer) — **LOCKED & FROZEN**
