# Ajeesh Vijayan Profile Customization Specification

> [!NOTE]
> This document details the profile customization applied strictly and exclusively to **Ajeesh Vijayan** (`id: 34`, Purchase & Fleet Manager, Purchase & Sourcing Department). All 11 previously frozen profiles remain 100% intact and unaffected.

---

### Profile Overview
- **User Name**: Ajeesh Vijayan
- **User ID**: `34`
- **Role**: `management`
- **Designation / Specialization**: `Purchase & Fleet Manager`
- **Department**: `Purchase & Sourcing`
- **Assigned Subordinates / Team**:
  1. **Sreeja** (`id: 88`, Assistant Purchase Manager)
  2. **Ashik** (`id: 41`, Driver - Fleet & Logistics)
  3. **Rahul Das** (`id: 59`, Senior Fleet & Logistics Officer / Driver)
  4. **Mahin KJ** (`id: 63`, Driver - Fleet & Logistics)
  5. **Stephin Pious** (`id: 77`, Driver - Fleet & Logistics)

---

### Modifications Applied

#### 1. Navigation & Profile Menu (`Navbar.jsx` & `App.jsx`)
- **Removed "Management Section" tab**:
  - The top navigation tab linking to `/management/reports` is removed when `isAjeeshUser(currentUser)` is true.
  - The "Management Tier Oversight Card" inside the profile dropdown is hidden for Ajeesh.
- **Removed "Users" tab**:
  - The top navigation tab linking to `/users` is removed when `isAjeeshUser(currentUser)` is true.
- **Route Guards**:
  - Direct URL access to `/management/*` and `/users` automatically redirects Ajeesh Vijayan to `/sourcing/allocations`.

#### 2. Company Schedule Calendar (`CompanyScheduleCalendar.jsx` & `SchedulePage.jsx`)
- **Calendar Filtering**:
  - Monthly view (`schedulesByDate`) displays **only** schedules belonging to Ajeesh Vijayan, Sreeja, and the 4 drivers (`[34, 88, 41, 59, 63, 77]`).
  - Daily view (`filteredDailyStaff`) renders **only** the 6 members of his fleet and purchase logistics roster.
  - Staff filter dropdown shows `★ Purchase, Fleet & Drivers (6)` containing:
    - Ajeesh Vijayan
    - Sreeja
    - Ashik
    - Mahin KJ
    - Rahul Das
    - Stephin Pious
  - Company-wide Department filter dropdown is hidden from his view.
  - Daily summary bar displays live scheduled counts for his fleet team (`X / 6 Fleet Staff Scheduled`).
- **Calendar Header**:
  - Header title for Ajeesh shows **"Fleet & Purchase Logistics Calendar"**.
  - Badge displays **"Purchase, Fleet & Drivers (6 Staff)"**.

#### 3. Task Assignment (`TaskModal.jsx`)
- **Assignee Scope**:
  - Inside the **Assign Task** modal, the assignee selector displays **only** Sreeja and the 4 drivers:
    - `Sreeja` (Assistant Purchase Manager)
    - `Ashik` (Driver)
    - `Mahin KJ` (Driver)
    - `Rahul Das` (Senior Fleet & Logistics Officer)
    - `Stephin Pious` (Driver)
  - Quick department category filter tabs (Signage, Interior, Accounts, etc.) are removed.
  - Search placeholder updated to: `"Search Sreeja or fleet drivers (Ashik, Mahin, Rahul, Stephin)..."`.
  - Submission validation enforces that tasks can only be assigned to Sreeja or the fleet drivers (`[34, 88, 41, 59, 63, 77]`).
