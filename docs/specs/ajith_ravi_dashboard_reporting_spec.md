# Dashboard & Multi-Tier Reporting Route Specification: Ajith Ravi

**User:** Ajith Ravi  
**ID:** `35`  
**Role:** `employee`  
**Specialization:** `Welder`  
**Department:** `Fabrication & Welding`  

---

## 1. Top Navbar Clean Design
- **Top Switcher Pill Removed for Welders & Employees**: The top ERP switcher pill is completely hidden for welders and employees (`currentUser.role === 'employee'`).
- The navbar stays clean and focused on branding and user profile/utilities, avoiding any duplicate tabs since all navigation tabs (**Allocated Tasks**, **Completed Tasks**, **Work Reports History**, and **Company Schedule & Calendar**) are directly integrated in the dashboard page below.

---

## 2. Dashboard Tabs & Mobile Optimization (`/workstation`)
1. **Allocated Tasks**:
   - Shows all pending tasks allocated to him from both the corporate task manager (`/api/tasks`) and work allocation reports (`/api/work-reports`).
   - Clean priority badges, shift info, target deadlines, and 1-click **"Submit Report for This Work"** button when tasks are assigned.
   - When all tasks are complete, cleanly states "All Allocated Tasks Up to Date! There are currently no pending tasks or allocations assigned to you."
2. **Completed Tasks**:
   - Dedicated tab for displaying and viewing all completed and signed-off tasks.
   - Shows completion timestamps, hours/duration logged, task descriptions, and who allocated each task.
3. **Work Reports History / Reporting Tab**:
   - The dedicated place for submitting and tracking daily work reports.
   - Features a clean action button: **"Give Daily Work Report"** with a single `+` icon.
   - Displays all submitted reports with live workflow statuses:
     - `● Pending Review` (Reported to Sunil Aliyar & Vijesh A V)
     - `✓ Accepted & Approved` (Signed off by supervisor)
     - `↗ Forwarded to [Next Tier]` (Remanan N N / Pratheesh K S / Anish Kumar / Manoj P M)
   - Highlighted callout banner for supervisor remarks and reply notes.
4. **Company Schedule & Calendar**:
   - Embedded interactive `CompanyScheduleCalendar` directly accessible inside the dashboard with monthly, weekly, and daily views.
4. **Mobile Responsiveness**:
   - Touch targets >= 44px.
   - Horizontally scrollable pill navigation tabs with no cutoffs.
   - Responsive 2x2 metric stat cards on mobile screens (`grid-cols-2 sm:grid-cols-4`).
   - Clean flex stacking for profile banner and actions.

---

## 3. Reporting Route & Escalation Hierarchy
When **Ajith Ravi** (or welders in the department) submits a work report:
```
Ajith Ravi (Welder, id: 35)
     │
     ▼ (Direct Report)
Sunil Aliyar (id: 85) & Vijesh A V (id: 81)  ── [Reply / Accept / Forward]
     │
     ▼ (Forward)
Remanan N N (Fabrication Manager, id: 71)    ── [Reply / Accept / Forward]
     │
     ▼ (Forward)
Pratheesh K S (Project Head, id: 21)         ── [Reply / Accept / Forward]
     │
     ▼ (Forward)
Anish Kumar (General Manager, id: 25)        ── [Reply / Accept / Forward]
     │
     ▼ (Forward)
Manoj P M (Managing Director, id: 19)        ── [Final Sign-Off / Approval]
```

### Escalation Details:
1. **Direct Reporting Tier**:
   - **Sunil Aliyar** (`id: 85`, Production Lead / Welder) and **Vijesh A V** (`id: 81`, Site Supervisor) are automatically preselected when Ajith Ravi opens the work report form.
   - On their workstation (`Team Reports for Review` tab), they have:
     - **Accept Report**: Immediately approves and signs off the report.
     - **Reply / Remark**: Inline reply box to send instructions or notes back to Ajith Ravi.
     - **Forward to Higher Tier**: Forward modal opens preselected to **Remanan N N** (`id: 71`, Fabrication Manager).
2. **Fabrication Manager Tier**:
   - **Remanan N N** (`id: 71`, Fabrication Manager) receives the forwarded reports.
   - Has **Accept**, **Reply / Remark**, and **Forward to Higher Tier** (preselected to **Pratheesh K S**, `id: 21`, Interior & Exterior Project Head).
3. **Project Head Tier**:
   - **Pratheesh K S** (`id: 21`) reviews and can forward to **Anish Kumar** (`id: 25`, General Manager).
4. **General Manager Tier**:
   - **Anish Kumar** (`id: 25`) reviews and can forward to **Manoj P M** (`id: 19`, Managing Director).
5. **Managing Director Tier**:
   - **Manoj P M** (`id: 19`, Apex Authority) provides executive review and final company sign-off.
