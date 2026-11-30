> HISTORICAL / SUPERSEDED: unexecuted local-runtime preparation, retained as evidence. The founder replaced this architecture with Cloud development. Commands below are not current instructions; see ../CLOUD_DATABASE.md.

# Local database baseline — Stage 0.2

**BLOCKED / not verified against a database.** The SQL, seed, tests and CLI commands are prepared; migration replay, database security tests and type generation have not run. Docker was unavailable and the founder explicitly requested skipping it. No remote project was accessed. The supplied root `.env.local` is not used by these commands.

## Tooling and Windows setup

Use the pinned Node/npm versions from README, then `npm ci`. Supabase CLI **3.4.0** is an exact development dependency in the single root lockfile; no global installation, account, login, link or hosted project is needed. Its local default and JSONC format are intentional v3 choices ([v3 changes](https://supabase.com/changelog/supabase-cli-v3), [configuration](https://supabase.com/docs/guides/local-development/cli/config)).

The normal Windows local Supabase stack requires a compatible container runtime. None is available here, and Docker setup/start is skipped as instructed. The experimental native runtime supports Linux and Apple silicon macOS, **not Windows** ([runtime requirements](https://supabase.com/docs/guides/local-development/docker-and-native-runtimes)). No alternative system runtime was installed or experimental stack enabled. If a local runtime is supplied later, run the following from the repository root in PowerShell; these commands target only the dedicated `rantelio-local` stack:

```powershell
npm run db:start
npm run db:reset
npm run db:types
npm run db:verify
npm run db:stop
```

`db:start` initializes an isolated local stack; `db:reset` **erases only that stack's local data**, replays migrations and inserts the fictional seed. Do not use the project ID for another application. `db:verify` starts that stack, resets/tests it twice, runs local database advisors, then checks generated types. It fails instead of skipping an unavailable database. `npm run test:db` runs SQL/pgTAP only; `npm run db:types:check` checks the existing generated file. Root `npm run verify` remains the application gate, not evidence that database tests passed.

`scripts/db-local.ts` uses a stable, project-specific temporary directory outside the repository. It copies only configuration, migrations, tests and seed, strips inherited credentials/connection URLs, and accepts a fixed local command allowlist. It never loads `.env.local`, selects a remote target, forwards arbitrary CLI flags, reads a hosted project's schema or falls back to one. The isolated copy refuses stale deleted SQL files. The cache is derived from the repository path; keep that path stable while a stack is running. CLI connection/status dumps are suppressed because they may include privileged local credentials. No actual application uses the database yet.

`npm run db:config:check` validates the local CLI configuration without starting a runtime. That check passed here; it does not validate SQL or database behavior. The advisor step in `db:verify` fails on warning/error findings rather than silently accepting them.

After startup, API `http://127.0.0.1:54321`, Postgres `127.0.0.1:54322`, Studio `http://127.0.0.1:54323`, and local email viewer `http://127.0.0.1:54324` are the configured endpoints. Signup is disabled; there are no auth redirects or external providers. Apps remain usable without any database or environment file. Future device/LAN integration requires deliberately configured local public endpoints and must never put private keys into public environment variables.

## Schema and integrity

The draft migration `supabase/migrations/20261130193509_foundation.sql` defines exactly 16 tables:

| Area | Tables |
|---|---|
| Identity/catalogue/tenancy | `profiles`, `categories`, `businesses`, `business_members` |
| Inventory | `locations`, `services`, `staff` |
| Tenant-safe assignments | `staff_services`, `staff_locations`, `service_locations` |
| Recurring local hours | `location_hours`, `staff_hours` |
| UTC exceptions | `closures`, `staff_time_off` |
| Policy/media metadata | `booking_settings`, `business_media` |

All have UUID primary keys and created/updated timestamps. Profiles reference Auth UUIDs; staff may exist without a login. Tenant children carry non-null business IDs; composite parent keys enforce same-business service/staff/location relationships. Staff hours additionally require a staff-location assignment. Foreign-key indexes are explicit. Update triggers prevent changing record/tenant identity or creation time and maintain updated time.

- Services store integer EUR cents (0–100,000,000), duration 1–720 minutes, and nonnegative buffers up to 240 minutes each. These are database bounds, not provider commercial limits.
- Business status, membership role/status, media type, locale, policy version, booking horizon/lead/cutoff/grid and coordinate pairs have checks. Category labels require both Greek and English.
- Recurring hours use Sunday=0 through Saturday=6 and minute-precision local `time`; end must follow start. Split overnight intervals at midnight and use separate intervals for breaks. GiST exclusions reject overlapping location hours or staff hours, including staff at different locations; adjacent half-open intervals are allowed.
- Absolute closures/time off use finite ordered `timestamptz` windows. Audit timestamps represent UTC instants; recurring schedules use `Europe/Nicosia`. No availability engine, DST slot resolution, authoritative schedule mutation or booking transaction is implemented here.
- Deferred constraint triggers require an active owner by transaction end, locking the business row for the ownership check. Seed creation inserts each business and membership in the same transaction. The invariant is database integrity, not a user-facing onboarding workflow.

Appointments, idempotency, events/outbox, invitations, favorites/reviews, admin roles, billing and health tables are deferred. The GUI's existing synthetic adapter is unchanged and is not the database seed or a production fallback.

## Security and Storage foundation

Every application table enables and forces RLS. Explicit table privileges are revoked from PUBLIC, anon, authenticated and service_role; there are no permissive client policies. Even a synthetic owner cannot access these tables through the API. Only the local migration/database administrator can seed or inspect them. This is intentionally a **deny baseline**, not completed tenant authorization. Stage 0.3 must introduce reviewed live-membership policies/grants without allowing self-elevation. Clients cannot create public-schema objects; private invoker trigger helpers have empty search paths and no client schema/execute grants.

CLI configuration also disables `api.auto_expose_new_tables`, requiring explicit grants for new public-schema objects instead of inheriting the permissive local/cloud default. The migration independently revokes/default-revokes access as defense in depth.

The `business-media` bucket is private, with a 5 MiB cap and JPEG/PNG/WebP MIME allowlist. Restrictive guards on Storage objects and bucket operations deny all client access to that bucket, even alongside another permissive policy. Media metadata paths must be `<business_uuid>/<object_uuid>.<safe_image_extension>`. No files or public URLs are seeded. A later authorized upload stage must replace these deny guards with owner/live-membership/path and publication-aware policies and validate actual file content. MIME/path checks alone do not prove a file is safe; no upload workflow is claimed.

## Seed, tests and generated types

`supabase/seed.sql` is local development data only: two unrelated draft businesses (Fictional Cedar Studio / Fictional Orbit Coaching), two distinct owners, two customers, four staff, four services, separate assignments, different hours/settings and sample closure/time-off records. UUIDs and timestamps are fixed; emails use reserved `rantelio.invalid`. Six Auth rows and profiles have **no passwords or Auth identities**, so they cannot sign in. No app authentication workflow is simulated. Seed data must never be applied to a hosted/production project.

`supabase/tests/foundation.test.sql` is rollback-only pgTAP: schema/seed assertions, UTC and timezone checks, grants/RLS/function restrictions, cross-tenant foreign keys, invalid price/duration/buffer/grid/window cases, identity and owner constraints, interval overlap/adjacency, anonymous/forged-owner denial and Storage restrictions. It temporarily widens grants/policies inside the rolled-back test to verify defense in depth. These tests are **authored, not executed** in this environment.

`npm run db:types` introspects only the local database and atomically writes `packages/contracts/src/database.types.ts`. Failed CLI output cannot overwrite it. `db:types:check` compares normalized actual output and fails on missing/stale types. **The generated file does not exist yet**; no hand-authored replacement or type export is presented as generated. Generate, inspect, commit and expose it from contracts only after a successful local replay. Static TypeScript/unit checks for the runner do not substitute for schema/type generation.

## Migration and review conventions

Create files with `npm run db:migration:new -- descriptive_name`; the pinned CLI assigns the UTC timestamp. Use ordered, reviewed, forward migrations, qualified identifiers, explicit grants/RLS and corresponding SQL tests. Never edit a migration after it is accepted/applied to a shared environment; use a forward fix. The current foundation is an unverified local draft and may still need corrections during replay. No `db push`, remote flag, access token or remote migration command is part of this stage.

Before completion: provide a supported local runtime; replay from clean/reset state twice; run the SQL suite and advisors; generate/check real types; review actual constraints, RLS/grants and Storage results; run application verification; record the exact evidence and only then check Stage 0.2 in STATUS/ROADMAP. The founder-deferred intermittent Stage 0.1 CI/browser issue remains deferred, with all existing tests retained. No Stage 0.3 or deployment is authorized.
