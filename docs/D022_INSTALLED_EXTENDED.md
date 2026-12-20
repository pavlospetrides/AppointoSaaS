# D0.2.2 installed verification and history reconciliation review

Resumed 20 December 2026 on draft PR #23, from application revision `a0410358b1e3d27e1fabdc1ff0b8cb62fac01d59`. The completed acceptance artifact was written on 15 December 2026 at 09:22:30 UTC. This resumption reviews and publishes that evidence; it does not rerun hosted acceptance, create fixtures or change application code.

## Confirmed installed acceptance

[acceptance.json](evidence/d022-installed-extended/acceptance.json) records **36 passed checks**, including successful fixture cleanup/preservation. It uses actual hosted password authentication and installed Supabase HTTP RPCs, with no fulfilled Auth/RPC response fixtures. One fault injection drops a response only after its real HTTP request commits.

- One Step 5 Save & Continue request returned HTTP200 / `saved:4`, persisted business hours and all three independent professional schedules, verified exact SQL rows and private owner authorization, and automatically reached Step 6.
- Back, full reload, switching professionals and Continue preserved the saved schedules without another batch. A dropped committed reply retained the draft/request key; reload and recovery automatically reached Step 6 with one receipt.
- Owner-approved early, late and normally closed-day hours work. Unapproved edits fail atomically with the exact professional/interval reason and approval hint. Duplicate and changed-payload requests, other tenants, employees, forged actors, anonymous requests and revoked actual Auth sessions have dedicated checks.
- All four card colors persisted through actual HTTP, authoritative reads, warm reopening, a second customization/reload, actual logout/password login and a fresh browser context. Rendered colors were checked. Light/Dark changed the surroundings while card colors and flip controls remained independent.
- Canonical availability/calendar/booking checks exercised the installed functions inside a rollback transaction. They preserve breaks, service buffers, other providers' limits, confirmed appointments, closures and leave. Revocation cannot invalidate a confirmed extended appointment. No fixture business was publicly published outside rollback.

[persisted-intervals.json](evidence/d022-installed-extended/persisted-intervals.json) contains the SQL values after the real UI commit: business Monday09:00–17:00; Maria Monday09:00–17:00; Giorgos Monday08:00–12:00 / 13:00–19:00 and Sunday10:00–14:00; Kostas Monday10:00–16:00. It records HTTP200 and one first-press batch. These are isolated synthetic-account results, not changes to BarberS or physical iPhone acceptance.

The final successful UI run used a fresh local Expo web export served statically. Preliminary attempt01 stopped at an incorrect Light selector, and attempt02 stopped when the Metro dev server exhausted its configured heap. Their failed result files/screenshots are retained. Both preliminary runs recorded successful owned-fixture cleanup/preservation. No assertions were relaxed to obtain the successful run. Local export/serving is not an application deployment.

## Preservation and fresh read-only confirmation

[preservation.json](evidence/d022-installed-extended/preservation.json) records **55 protected tables**, unchanged original onboarding receipts, all inspected function definitions/ACLs and RLS policies, and unchanged migration history after invocation-only cleanup. The exception is recorded normal anonymous marketplace rate-limit activity: two buckets increased from0 to2; original quota rows were retained. No shared quota reset was performed.

On 20 December, [resumption-verification-2026-12-20.json](evidence/d022-installed-extended/resumption-verification-2026-12-20.json) revalidates the recorded check count/result and artifact checksum, repeats only the read-only installation comparison, and confirms zero remaining rows for the recorded fixture business, staff, hours, bookings, authorizations, receipts and owner profile, plus zero marked installed-test Auth users/businesses across attempts. It does not assert that the entire live database is unchanged over five days of normal founder activity. The historical before/after preservation applies to the recorded test run. This resumption performed no business-data writes and did not modify the real BarberS schedules.

## Exact migration identity and mismatch

- File: `supabase/migrations/20261215072705_owner_extended_professional_hours.sql`.
- Version/name: `20261215072705` / `owner_extended_professional_hours`.
- Approved and freshly verified SHA256: `b7181499fa24b1094d3ca6d9b01a81f77ca6a9baee2451756a14f197e205def2`.
- The **42 read-only checks pass** again: approved function bodies and derived parser/trigger/projection changes match, expected owner/search_path/security modes match, and forced RLS plus restricted table/sequence/helper permissions are present.
- The pinned CPU Clinic / rantelio development project `pdraombytacqqseueuvf` has **55 ledger entries**, with the latest at `20261214120000_business_setup_preferences`. The local directory has56 migrations. The sole local-only version is `20261215072705`; there are no remote-only versions.
- The installed ledger has columns `version` (required text), `statements` (nullable text array), and `name` (nullable text). It has no checksum column. The approved local file hash and installed object comparisons establish the expected migration identity; the database does not retain proof of the originally executed file's exact bytes.

This is installed schema with missing history registration, consistent with executing the SQL without the CLI's history registration. The catalog alone does not establish which installation method was used. Replaying this migration is inappropriate: its rename/create operations are already installed. No migration SQL, schema change, ledger insert/update/delete or history repair was executed during the resumption.

## Proposed history-only reconciliation — NOT executed

After **separate founder approval**, prefer the supported pinned Supabase CLI **3.4.0** history repair for this one version, using a clean isolated working directory containing the reviewed local migrations and the existing explicit TLS-validated development connection. CLI version/help was inspected without a database command; root `.env.local` was not edited.

For review only, the intended operation is:

```text
supabase migration repair 20261215072705 --status applied --remote=pdraombytacqqseueuvf
```

The [versioned Supabase repair documentation](https://github.com/supabase/cli/blob/v3.4.0/apps/cli/docs/supabase/migration/repair.md) describes applied-status repair as inserting a migration-history record. The [push documentation](https://github.com/supabase/cli/blob/v3.4.0/apps/cli/docs/supabase/db/push.md) directs history-only inserts/deletes to `migration repair` without actually running the migration. The proposal is not `db push`, migration replay, reset, squash, repair-all or a new migration.

Required safeguards for the separately approved operation:

1. Recheck the explicit pinned endpoint/connection, approved LF file checksum, installed-object checks and the sole missing version immediately before repair. Stop for unexpected drift.
2. Save an ignored server-only backup of all55 existing ledger rows (including statements) and current schema/ACL/RLS plus business-data fingerprints. Keep credentials out of commands/output; do not rely on an implicit linked/local project.
3. Mark only `20261215072705` applied using the supported CLI history operation. Do not execute the application's migration statements. Do not alter/delete any existing ledger record or use a blanket repair.
4. Read back the ledger: expect56 entries, precisely one new version with the expected name/source statements, and all prior55 rows identical. Confirm schema/function/ACL/RLS and business-data fingerprints unchanged. Keep the approved file checksum in the review evidence because the ledger itself has no checksum field.

If the approved operation would require any other change, stop and report it. No reconciliation is approved by publishing this proposal. PR #23 remains draft, and physical iPhone acceptance remains an open release gate. No merge, deployment, D0.3 or ordered-stage advancement; progress stays18/21.

## Review and validation

All four uncommitted files were preserved and reviewed: the installed acceptance runner, browser tests, canonical rollback probes and read-only installation verifier. They pin the development endpoint through existing TLS-validated helpers; fixture mutation/cleanup is guarded by invocation identity, owner/business identity and trusted synthetic metadata. The acceptance runner compares original data, receipts, schema/grants/RLS and history before/after cleanup. The canonical probes roll back their fixture publication/bookings. None executes migration SQL or repairs history. No application or migration file changed in this resumption.

Validation passed under pinned Node 24.22.3: tools TypeScript, ESLint for all four scripts, staged diff whitespace checks, and credential scanning across 23 staged files plus 162 existing public web/mobile artifacts. No credential values were emitted. The earlier completed 36-check acceptance was not repeated; earlier application CI evidence remains attached to application revision `a041035`. Skills: Supabase for catalog/permission/history review, verification-before-completion for recorded evidence and targeted checks. No subagents used.
