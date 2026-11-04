# 🔒 Frozen Profile Specification: Sona Francis (Signage Designer)

**Profile Status**: `FROZEN & LOCKED`  
**Effective Date**: October 31, 2026  
**User ID**: `11`  
**Email**: `sonafrancis109@gmail.com`  
**Role**: `designer`  
**Department**: `Signage`  
**Designation**: `Signage Designer`  
**Direct Supervisor**: `Shinod N T` (Signage Project Head, `id: 33`)

---

## 1. Locked Navigation & Workspace Rules

1. **Top Navigation Bar ([Navbar.jsx](file:///d:/Designers%20Task%20Scheduler/client/src/components/Navbar.jsx))**:
   - **Quick-Switch Pill Bar**: Provides a clean, dedicated 2-section switcher:
     - `✨ Designer Section` (Active when on `/designer`, routes directly to her workstation)
     - `📅 Company Schedule and Calendar` (Active when on `/schedule`, routes directly to her personalized calendar)
   - **Management Module Guards**: Cross-department modules (*Management Section*, *Sourcing & Fleet*, *Accounts & Finance*, *Users*) remain strictly hidden for regular designers.
   - **Route Access ([App.jsx](file:///d:/Designers%20Task%20Scheduler/client/src/App.jsx))**: Designers are authorized to access `/schedule` and `/schedule/*`, which automatically runs in `isIndividualOnly` mode.

2. **Workstation Tab Strip ([DesignerPopup.jsx](file:///d:/Designers%20Task%20Scheduler/client/src/components/DesignerPopup.jsx))**:
   - **Tabs available**:
     1. `Today's Tasks` (active sprint tasks)
     2. `Upcoming` (scheduled future tasks)
     3. `Completed History` (finished tasks log)
     4. `Team Leaderboard` (department and team rankings)
     5. `Work Reports` (daily deliverable logs)
   - *Note*: `Schedule & Calendar` is accessed exclusively through the top navbar quick-switch section (`Company Schedule and Calendar`), keeping the workstation tab bar completely clean.
   - **Tactile Feedback Fix**: Spring scale animation (`transform: scale(0.96)`) is applied exclusively to individual clicked tab buttons via `.segmented-pill-track button:active`, ensuring the parent flex strip never shrinks as a whole unit.

---

## 2. Individual Schedule & Calendar Specification

1. **Role-Locked Data Visibility ([CompanyScheduleCalendar.jsx](file:///d:/Designers%20Task%20Scheduler/client/src/components/CompanyScheduleCalendar.jsx))**:
   - For Sona Francis, `isIndividualOnly` evaluates to `true`.
   - **Restricted Dataset**: Fetches and displays **only schedules and tasks assigned to Sona Francis** (`user_id = 11`).
   - **Privacy Protection**: Dropdown selectors for other personnel and cross-department filters are hidden; personnel selection is permanently locked to Sona Francis.
   - **Personalized Copy**: Headers and sections dynamically adapt to `"My Schedule & Calendar"`, `"My Day Agenda & Deliverables"`, and `"Your Tasks / Entries"`.

2. **No Task Assignment Privileges**:
   - Sona Francis cannot allocate or assign tasks to herself or colleagues.
   - All `+ Assign Task` buttons and `+` creation icons across the calendar header, day agenda, individual date cells, and person summary cards are completely suppressed for her profile.
   - Task assignment remains restricted exclusively to Management, Supervisors, and Senior Designers (`canAssignTask`).

---

## 3. Work Transfer Notification Rules

1. **Banner Recipient Format**:
   - When a task transfer is routed to Sona Francis, the notification banner displays:
     $$\text{"From [Sender Name] } \longrightarrow \text{ To You"}$$
   - Any hardcoded legacy placeholder (e.g., `"George Thomas"`) is permanently sanitized.

---

## 4. Work Reports & Delivery Rules

1. **Submission Modal ([WorkReportModal.jsx](file:///d:/Designers%20Task%20Scheduler/client/src/components/WorkReportModal.jsx))**:
   - **Progress Slider Removed**: The `Progress %` range slider is eliminated.
   - **Middle Layout**: Clean, balanced 2-column layout:
     - Column 1: `Hours Spent` (numeric with clock icon, defaults to 8)
     - Column 2: `Work Status` (dropdown: *Fully Completed*, *In Progress / Partial*, *Delayed / Pending Materials*, *Needs Assistance*)
   - **Direct Recipients Checklist**:
     - Pre-populated with the 5 designated stakeholders:
       1. ☑️ **Shinod N T** *(Signage Project Head)*
       2. ☑️ **Shahana Jabbar** *(Senior Signage Designer)*
       3. ☑️ **Akhil P Kumar** *(Senior Signage Designer)*
       4. ☑️ **Sreelakshmi R** *(Front Office Manager 1)*
       5. ☑️ **Neethu Vijayan** *(Front Office Manager 2)*
     - Features 1-click **"Select All / Deselect All"** toggle.
     - Validation enforces that at least 1 recipient is checked before submission.

2. **Delivery & Audit Trail**:
   - Submitted reports store `selected_recipients` JSON array in `employee_work_reports`.
   - On the workstation card, submitted reports display delivery badges:
     $$\text{Sent to: Shinod N T } \bullet \text{ Shahana Jabbar } \bullet \text{ Akhil P Kumar } \bullet \text{ Sreelakshmi R } \bullet \text{ Neethu Vijayan}$$
   - Real-time Socket.IO broadcasts ensure all chosen recipients receive the report in their active dashboards.

---

## 5. Frozen Regression Safeguards

> [!IMPORTANT]
> All frozen profiles are strictly protected:
> 1. **Manoj P M (`id: 19`)** — Managing Director
> 2. **Abhishek Shaji (`id: 7`)** — Signage Designer
> 3. **Ajith Reghunath (`id: 6`)** — Signage Designer
> 4. **Niranjan Bose (`id: 9`)** — Signage Designer
> 5. **Sona Francis (`id: 11`)** — Signage Designer
