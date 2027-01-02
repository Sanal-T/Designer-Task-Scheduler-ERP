# Project timers rollout

The shared scheduler uses PostgreSQL. The server expects the new columns before it accepts work. SQLite applies the same migration on startup.

## Before the maintenance window

- Review the release files together. The workspace also contains enquiry edits that need their own release decision. Keep a copy of the currently deployed server and client assets.
- Run `node --test server/tests/*.test.js client/src/utils/*.test.js` from the repository root. The optional PostgreSQL test uses `DTS_TEST_PG` and creates fixture tables. Use an empty disposable database for that test.
- Build the client outside the served directory with `npm run build --prefix client -- --outDir ../staged-project-client`. The running server serves `client/dist` directly.
- Arrange a window for designers to pause work and sign in again. Check for remaining running timers and record card and log counts, active seconds by card, and session seconds by designer.

## During the window

1. Stop writes and take a fresh PostgreSQL backup. Restore the backup to an isolated database and verify the recorded counts and totals.
2. Run [006_project_tasks.sql](./006_project_tasks.sql) against the restored database first. Check the same totals after migration. Apply it to the shared database using the approved database account with SQL errors set to stop execution.
3. Release the matching server and staged client together. Restart the scheduler and check `/api/health` and `/api/ready`. Keep unrelated integrations and reminder settings unchanged.
4. Sign in again and check the designer dropdown, pause, resume, repeated work and both completion actions. A paused or active task must prevent project closure. Confirm a designer cannot read another designer’s hours or fetch the project report.
5. With the developer or admin role, open **Dashboard** and **Project reports**. Verify time totals in the dashboard, PDF and Excel. Use **Link an existing card** only after checking the card number, designer and date. Matching names alone do not establish project identity.

## Recovery

Before accepting new work, revert both app builds if checks fail. The schema additions can remain in place. If the data check fails, restore the verified backup while writes are stopped and check the counts again. If new work has already been recorded, preserve those sessions before any restore and reconcile them against the backup.

Older sessions with no reliable completion boundary appear as earlier work. Their recorded time is retained. A currently paused or running legacy session receives its task identifier on the next timer action.
