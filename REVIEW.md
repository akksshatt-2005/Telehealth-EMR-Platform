# Doctors Portal release review

Base commit `b502298`. Hold release for real patient data. This is a repository-wide triage and targeted workflow review. It does not certify compliance or cover every line, device or integration.

## Changes and operational impact

- Reception can search today's visits by name, phone, reference or token and combine that with a status filter. Counts show visible versus total visits. Search cancels obsolete requests, labels cached results and no longer deletes stored prescriptions when a query returns no matches.
- The parent owns polling and socket updates. Removing the second timer cuts periodic queue requests from about 13.5 to 6 per minute per reception tab, excluding socket events and manual refreshes. Lazy loading moved reception into a separate 44.65 kB chunk. The doctor entry still weighs 515.83 kB minified.
- Failed check-ins keep the form and report uncertainty. Check the queue before retrying partial batches. Staff need a working backend to sign in and confirm check-ins. Offline check-in no longer produces a local success.
- Middleware now applies to its own route prefixes. The previous doctor-only medicine and analytics middleware blocked reception before OPD requests reached their handler. OPD explicitly requires clinic staff.
- Production rejects simulated payments and unconfigured webhook verification. Demo login requires explicit development configuration. Automatic sign-in using embedded passwords was removed from queue and intake requests.

## Deployment gates

1. **Database** — Back up and rehearse restore first. The new migration adds the receptionist role, prescription PDF URL and two clinical tables. For an existing database created with db push or manual SQL, compare the schema and reconcile existing tables, constraints and migration history before running Prisma migrate deploy. The migration assumes those two tables are absent. Provision named staff accounts. Move OPD table initialization and private note DDL from controllers into reviewed migrations before using a restricted runtime role.
2. **Clinical data integrity** — Verify prescription saves during outages, particularly the independent in-memory fallback in offlinePrescriptionController.js. Exercise simultaneous changes on separate devices, logout during writes, and reconnection after a partial batch. Check queue write latency under load because token allocation now serializes check-ins using a PostgreSQL table lock.
3. **Privacy and access** — Remove fallback signing secrets in backend/middleware/authMiddleware.js and controllers. Require deployment secrets at startup. Review device storage of prescriptions and tokens, logout cleanup, staff permissions for private notes and deletion, publicly bundled signature images and log redaction. Verify audit trails, retention, backups and applicable health privacy obligations before entering patient information.
4. **Payments and integrations** — Use production environment settings and provider-managed secrets. Rehearse successful, declined, duplicate and interrupted payments and reconciliation in provider sandbox. Exercise OTP, storage, notifications, video and booking on staging. Confirm worker restart behavior because backend/services/queueService.js keeps jobs in memory. Configure both frontend URLs per README.
5. **Performance and maintenance** — Profile analyticsController.js queries against realistic data volumes. Several fetch full result sets for application-side processing. Measure database aggregation and pagination before rollout. Split the large doctor component further, resolve hook dependency warnings, upgrade the deprecated Multer 1.x dependency and add CI checks.

## Verification

Both Vite builds and lint commands completed. Lint reported 93 doctor and 7 patient warnings. Backend JS syntax, Prisma validation and client generation passed. Run `cd backend && node --test clinic.test.js` for the two isolated middleware and payment tests. A temporary jsdom harness checked combined filters, reset and stale response ordering. A disposable PGlite database applied all three migrations and matched all 120 Prisma columns by name, type and nullability. This did not compare every constraint or exercise an upgrade with existing data.

No live database, provider, load, cross-device, visual browser or full end-to-end tests were run. Existing integration scripts require configured services and some write records. No deployment or live data changes were made.

## Front desk follow-up

- Reproduced prior vitals carrying into another patient and a rejected fee change being shown as saved. Selecting a record now resets visit fields. New Patient clears the loaded visit. Family registration uses a phone query. A single reference cannot be submitted for several names.
- Queue mutations require confirmation. Only waiting visits can be removed, including when consultation begins while a confirmation dialog is open. The queue API returns an error when storage fails. Refresh failures leave the last confirmed list visible with a warning in reception. The clinic day follows Asia/Kolkata.
- A temporary jsdom harness verified patient switching, successful and rejected fees and removals, filters and stale searches. A separate temporary PGlite harness simulated database failures on queue reads, check-in and fee writes.
- Ran Prisma migrations against disposable local PostgreSQL. Four simultaneous requests for three synthetic patients produced three distinct tokens and references. The test also verifies invalid fees, a successful UPI update and stale cancellation. To repeat, configure DESK_TEST_URL for an empty migrated local database named desk_test and run `node --test frontDesk.test.js` from backend. It writes synthetic visits and skips when the variable is absent.
