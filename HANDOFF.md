# Inter Ext Workflow ERP handoff

## Project goal

An internal, network-accessible ERP for Inter Ext's signage, interior and exterior work. Connect enquiries to design tasks, quotations, job cards, production, installation, accounts, complaints and reporting. Staff use the host machine's IP and port; the host serves the application and its integrations.

## Architecture

- **Client** — React 18, Vite, React Router, Socket.IO client, Lucide icons and shared CSS. The production build is served from `client/dist` by Express. The client includes dashboards, registers, modals, exports and workstations.
- **Server** — Node.js and Express 5. `server/index.js` mounts API routers, serves uploads with access checks, serves the SPA and starts Socket.IO and background services. Default port is 5050, bound to all interfaces.
- **Data** — `server/database.js` chooses PostgreSQL when `DATABASE_URL` is set, otherwise SQLite. `REQUIRE_POSTGRES=true` prevents accidental SQLite fallback. The PostgreSQL adapter translates some SQLite-style SQL and callback operations. SQLite stores data in `server/database.sqlite`. PostgreSQL migrations live in `server/migrations`. Review the target database and backup before applying SQL.
- **Access** — `server/services/access.js` controls staff authorization when `STAFF_SECURITY=true`, including socket and file access. Authentication and password handling are in the auth routes and password service. Check server authorization for every new route and event.
- **Integrations** — Local WhatsApp pairing via Baileys and the WhatsApp service, calendar sync and accounts reminders. The host owns the linked session. Client users access the host's dispatch flow. Keep send confirmation and avoid unsolicited or bulk sends.
- **Deployment** — `ecosystem.config.cjs` defines PM2 process `designers-task-hub` on Windows. Startup scripts are under `scripts/`. Health endpoints are `/api/health` and `/api/ready`.

## Key files

| Path | Purpose |
| --- | --- |
| `client/src/App.jsx` | Routing, session and app-wide UI/socket handling |
| `client/src/components/EnquiryRegister.jsx` | Enquiry table, workflow actions and enquiry dialogs |
| `client/src/workflowStatuses.json` | Canonical workflow status labels and stages |
| `client/src/components/EmployeeWorkstation.jsx`, `DesignerPopup.jsx` | Employee and designer task workflows |
| `client/src/components/AccountsDashboard.jsx`, `AccountsCalendarTab.jsx` | Purchases, accounts and compliance calendar |
| `client/src/components/ProjectReports.jsx`, `CompanyWideReportingCenter.jsx`, `StaffTimeAnalytics.jsx` | Reporting views |
| `client/src/components/WhatsAppDispatchModal.jsx` | Message preview and confirmation UI |
| `client/src/utils/projectReport.js`, `projectReportPdf.js`, `enquiryReportPdf.js` | Report preparation and exports |
| `server/routes/enquiries.js` | Enquiry CRUD, assignment, quotation, job card, site visit and WhatsApp endpoints |
| `server/services/enquiryAssignment.js` | Transactional designer/task assignment |
| `server/routes/accounts.js`, `sourcing.js`, `complaints.js` | Accounts, procurement and complaints APIs |
| `server/routes/tasks.js`, `workReports.js`, `schedules.js` | Task timing, reports and schedules |
| `server/routes/users.js`, `auth.js`, `employeeProfiles.js`, `orgStructure.js` | Identity, profiles and reporting structure |
| `server/services/localWhatsAppService.js`, `whatsappService.js`, `accountsReminderService.js` | Pairing, dispatch and reminder scheduling |
| `server/services/autoPauseService.js` | Task timer cutoff at 8 pm IST and startup catch-up |
| `server/migrations/005_enquiry_workflow.sql`, `sqliteWorkflow.js` | Workflow history and legacy status handling |
| `server/tests/`, `client/src/utils/projectReport.test.js` | Existing automated tests |
| `docs/specs/`, `docs/CHANGELOG.md` | Role-specific decisions and change history |

## Decisions made

- Link each stage form to the original enquiry. Show assignments in My Forms and the Enquiry Register. Restricted staff see only information needed for their assignment.
- Require the current form before advancing. Save drafts, preserve prior submissions and prefill shared fields from the latest permitted values. Allow a Recce skip with a reason. Managers can reassign. Start existing active enquiries at their current stage and leave completed records intact.
- Earlier agreed defaults were enquiry receiver for Enquiry and Qualified, actual visitor for Recce, and preparer for Proposal. The final signage SOP assigns enquiry, qualification and first proposal to the Customer Relation Manager. Resolve this mapping before enforcing new rules.
- Final signage SOP dated 28 December is the planning reference. It has 12 stages, checklists A–N and three gates. Design requires accepted proposal and design advance. Production requires Finance-confirmed order advance. Packing requires final production-manager QC signature.
- Design starts at ₹1,000 with three edits included, then at least ₹500/hour. Project head checks final design before quotation. Quote validity is 15 days. Aim for three options when detailing is ours. Customer obtains permissions.
- Standard advance is 80% including tax. Below 80% on projects up to ₹10,000 requires joint project head, designer, coordinator and GM decision. Above ₹10,000 inform management before accepting.
- Board warranty follows material, typically 2–5 years. Workmanship is one year. Initial AMC after one year is 10% of project cost, with scaffolding and materials extra. Complaints target 48 hours under warranty and two days generally.
- Heads report on WhatsApp before 6 pm, reviewed through GM. Plan reports by project and employee for daily, weekly and monthly periods. Next-day worker/project/vehicle assignments are compulsory in the SOP.
- WhatsApp sending requires explicit confirmation. Keep automatic reminders paused unless explicitly authorized. Never use production client numbers for tests without authorization.

## Current state

- Repository includes working ERP screens and API routes for enquiries, tasks, accounts, purchases, sourcing, schedules, complaints and reporting. The workflow status/history migration exists. Check actual deployment version and database migration state before changing live records.
- The [employee data collection plan](https://chatgpt.com/space/page_9e12b19da36c8191a5ecc8bbd25b77dc) incorporates the supplied signage SOP and proposal, PO and QC formats. The full SOP form/gate rollout is planned work. Confirm existing functionality before implementing each part.
- Supplied reference files are in the user's Downloads folder. Final SOP has 25 pages, first version 21. Word proposal, PO and QC templates were reviewed. Their fields include signatures, item amounts, tax and warranty terms.
- Working tree was clean before this handoff document was added. Latest inspected commit was `aa486d2`. Runtime, database contents, PM2 state and live WhatsApp delivery were not tested during this documentation task.

## Bugs and open items

These are open checks and decisions. They have not all been reproduced as bugs.

1. Reconcile the separate mock-up charge decision with the Word proposal, which bundles mock-ups and design. Minimum mock-up charge is unspecified.
2. Confirm refund terms in the proposal and the name/signature requirement in Checklist F. The final SOP includes both.
3. Decide whether Word formats need the logo and theme applied. Confirm purchase and accounts daily report layouts. Earlier daily sheet used Front office terminology and lacked purchase/accounts tabs.
4. Verify role assignment for Customer Relation Manager versus the original enquiry receiver rule. Define manager override and audit history.
5. Verify deployed WhatsApp reminder pause and delivery acknowledgment before any live sending. A previous send appeared unconfirmed and a recipient reported no delivery. Avoid retries without checking the chat.
6. Verify feedback photo sharing configuration and consent before enabling public image links. Test link prefill for client name and division with a non-client fixture.
7. Validate stage gates on all server mutation paths and both database adapters. Check old or unmapped statuses flagged for review.

## Next steps

1. Review the draft plan and supplied formats with the owner. Resolve the open decisions above.
2. Map checklist A–N to fields, ownership, required evidence, approval and stage transitions. Keep Signage rules scoped to Signage until other division rules are supplied.
3. Pilot Enquiry and Qualified forms with draft/submission history, access checks and manager reassignment. Add Recce and Proposal with skip reasons and document generation.
4. Add design, quotation, advance and QC gates with server-side checks. Test direct API calls as well as UI actions. Preserve existing data and provide migration/rollback instructions.
5. Generate reports from recorded activities. Add project/designer filters and GM review. Verify purchase/accounts requirements and export totals with sample records.
6. Test on an isolated database and staging host. Back up production, review migrations and deploy deliberately. Verify health, permissions and UI after deployment. Keep messaging disabled during automated tests.

## Commands to run and test

Run from PowerShell in the repository root. Use a disposable database for development. Do not start a second server against the live database or linked WhatsApp session.

```powershell
Set-Location 'D:\Designers Task Scheduler'
npm ci
npm ci --prefix client
npm run build
node --test server/tests/access.test.js server/tests/auth.test.js server/tests/deployment.test.js client/src/utils/projectReport.test.js
```

For an isolated local server, configure `server/.env` with a test database and appropriate access settings first. Disable background jobs to avoid timers and gateway startup.

```powershell
$env:SCHEDULER_BACKGROUND_JOBS = 'false'
$env:WHATSAPP_REMINDERS_PAUSED = '1'
$env:PORT = '5051'
npm start
# In another terminal
Invoke-RestMethod http://localhost:5051/api/health
Invoke-RestMethod http://localhost:5051/api/ready
```

`npm run dev` builds the client and starts the server. For UI-only iteration, `npm run dev --prefix client` starts Vite. Inspect `client/vite.config.js` for proxy settings.

On the authorized Windows host, inspect `pm2 status` and `pm2 logs designers-task-hub --lines 100`. After a reviewed build and backup, use `pm2 restart designers-task-hub --update-env` with the correct PM2 home and privileges. Review `RESTART_SERVER.bat` before use because it force-kills processes listening on port 5050.

## Operational safety

- Never commit `server/.env`, database files, `server/whatsapp_auth/`, uploads or credentials. Check ignore rules and tracked files before committing.
- Treat client details, employee profiles, financial records, calendar feeds and session files as sensitive. Avoid copying secrets into logs or handoff documents.
- Use test fixtures for automated tests. Do not send bulk WhatsApp messages. Obtain confirmation for each real send and check delivery before retrying.
