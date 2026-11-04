# Akhil P Kumar & Shahana Jabbar - Work Reports & Task Allocation Specification

## 1. Overview
Senior Signage Designers **Akhil P Kumar** (`id: 8`) and **Shahana Jabbar** (`id: 10`) have an integrated **Work Reports** tab (`/designer?tab=work-reports`) in their profile:
1. **Work Reports Section**:
   - Tab layout:
     - **My Reports** (first and active by default)
     - **Graphic Designers Reports** (shows reports submitted by graphic designers under them: Ajith Reghunath, Sona Francis, Niranjan Bose, Abhishek Shaji)
   - Summary stat cards:
     - Total Allocations
     - Reports Submitted
     - Team Designers Active
     - Reported Hours
2. **Action Buttons**:
   - `+ Give Work Report`: Opens the report modal allowing the senior designer to log and submit direct daily work progress, detailed tasks, hours, materials, obstacles, and select direct recipients.
   - Note: The `+ Allocate Work` button has been removed per user instruction.

---

## 2. Updates & Fixes
- **Removal of "Allocate Work" button (2-Nov-2026)**:
  - Removed the `+ Allocate Work` button from the header action area of the Work Reports tab in [`client/src/components/DesignerPopup.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/DesignerPopup.jsx).
  - Senior designers now have the Refresh button and `+ Give Work Report` button in their action bar.
- **Bug Fix (2-Nov-2026)**:
  - Fixed parameter destructuring and safe fallbacks for `allEmployees` so modal rendering never encounters runtime errors.

---

## 3. Preserved Frozen Profiles
- **Manoj P M** (`id: 19`, MD)
- **Abhishek Shaji** (`id: 11`)
- **Ajith Reghunath** (`id: 7`)
- **Niranjan Bose** (`id: 9`)
- **Sona Francis** (`id: 12`)
- **Akhil P Kumar** (`id: 8`)
