# Interior & Exterior Designers Reporting Chain Specification

## 1. Overview
The reporting system for Interior & Exterior Designers (**Deepthy K C**, **Gokul K**, **Sineesh Sasi**) follows a dedicated multi-tier sequential forwarding escalation route:

```mermaid
flowchart TD
    A["Interior & Exterior Designers<br/><b>Deepthy K C</b> (ID 12)<br/><b>Gokul K</b> (ID 14)<br/><b>Sineesh Sasi</b> (ID 15)"]
    -->|1. Direct Daily Report| B["Senior Interior & Exterior Designer<br/><b>George Thomas</b> (ID 13)"]
    B -->|2. Forward Report| C["Interior & Exterior Project Head<br/><b>Pratheesh K S</b> (ID 21)"]
    C -->|3. Forward Report| D["General Manager<br/><b>Anish Kumar</b> (ID 25)"]
    D -->|4. Forward Report| E["Managing Director (Apex Authority)<br/><b>Manoj P M</b> (ID 19)"]

    style A fill:#e0f2fe,stroke:#0284c7,stroke-width:2px
    style B fill:#fef3c7,stroke:#d97706,stroke-width:2px
    style C fill:#ede9fe,stroke:#7c3aed,stroke-width:2px
    style D fill:#dbeafe,stroke:#2563eb,stroke-width:2px
    style E fill:#fef08a,stroke:#ca8a04,stroke-width:2px
```

---

## 2. Tier Details & Responsibilities

| Level | Personnel | Role / Title | Action & Destination |
| :--- | :--- | :--- | :--- |
| **Tier 1 (Submit)** | **Deepthy K C** (`12`)<br/>**Gokul K** (`14`)<br/>**Sineesh Sasi** (`15`) | Interior & Exterior Designers | Submits daily work report. Direct recipient is automatically set to **George Thomas**. |
| **Tier 2 (Senior)** | **George Thomas** (`13`) | Senior Interior & Exterior Designer | Receives reports in his **Work Reports** tab (`/designer?tab=work-reports` under *Interior & Exterior Designers Reports*). Reviews work and clicks **Forward to Pratheesh K S**. |
| **Tier 3 (Project Head)** | **Pratheesh K S** (`21`) | Project Head - Interior & Exterior | Receives forwarded reports from George Thomas. Reviews progress and clicks **Forward to Anish Kumar**. |
| **Tier 4 (GM)** | **Anish Kumar** (`25`) | General Manager | Receives forwarded reports from Pratheesh K S. Reviews operational throughput and clicks **Forward to Manoj P M**. |
| **Tier 5 (Apex MD)** | **Manoj P M** (`19`) | Managing Director | Receives final escalated reports in **Director Dashboard** / **Executive Leadership Reports** for executive directives and sign-off. |

---

## 3. Implementation Details

1. **Hierarchy Service ([`server/services/reportingHierarchyService.js`](file:///d:/Designers%20Task%20Scheduler/server/services/reportingHierarchyService.js))**:
   - `resolveReportingChain(user)` maps Deepthy, Gokul, and Sineesh to:
     - `supervisor`: George Thomas (`id: 13`)
     - `projectHead`: Pratheesh K S (`id: 21`)
     - `generalManager`: Anish Kumar (`id: 25`)
     - `director`: Manoj P M (`id: 19`)
     - Full 5-step sequential audit chain.

2. **Frontend Hierarchy Utility ([`client/src/utils/companyHierarchy.js`](file:///d:/Designers%20Task%20Scheduler/client/src/utils/companyHierarchy.js))**:
   - `getEmployeeReportingManager` reflects:
     `George Thomas ➔ Pratheesh K S ➔ Anish Kumar ➔ Manoj P M`.

3. **Work Reports Modal ([`client/src/components/WorkReportModal.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/WorkReportModal.jsx))**:
   - For Deepthy, Gokul, and Sineesh:
     - Direct default recipient is **George Thomas** (`id: 13`).
     - Shows the dedicated blue informational banner illustrating the exact 4-tier chain.

4. **Designer Portal ([`client/src/components/DesignerPopup.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/DesignerPopup.jsx))**:
   - For **George Thomas**:
     - Work Reports tab displays `My Reports` and `Interior & Exterior Designers Reports`.
     - Direct **`Forward to Pratheesh K S`** action button on each team designer report.
     - Displays `✓ Forwarded to Pratheesh K S` badge once forwarded.

5. **Forwarding Modal ([`client/src/components/SupervisorForwardModal.jsx`](file:///d:/Designers%20Task%20Scheduler/client/src/components/SupervisorForwardModal.jsx))**:
   - Dynamically resolves destinations:
     - George Thomas ➔ **Pratheesh K S (Project Head)**
     - Pratheesh K S ➔ **Anish Kumar (General Manager)**
     - Anish Kumar ➔ **Manoj P M (Managing Director)**

---

## 4. Unaffected Frozen Profiles
- ✅ **Manoj P M** (`id: 19`, Managing Director)
- ✅ **Abhishek Shaji** (`id: 7`, Signage Designer)
- ✅ **Ajith Reghunath** (`id: 6`, Signage Designer)
- ✅ **Niranjan Bose** (`id: 9`, Signage Designer)
- ✅ **Sona Francis** (`id: 11`, Signage Designer)
- ✅ **Akhil P Kumar** (`id: 8`, Senior Signage Designer)
- ✅ **Shahana Jabbar** (`id: 10`, Senior Signage Designer)
