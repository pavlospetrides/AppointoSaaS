# Supabase Cloud development — Stage 0.2

Stage 0.7 adds appointments, append-only events, private booking requests/manual contacts/outbox, five transactional booking RPCs, shared contracts and operational reservation protection on the same pinned project. Three forward migrations were rehearsed with rollback before application; actual schema types were regenerated. See [BOOKING](BOOKING.md) and [STATUS](STATUS.md) for current contracts and acceptance. Guarded tooling now recognizes only the named appointment tables and explicitly marked `stage07-…@rantelio.invalid` synthetic accounts/businesses. `npm run test:booking:cloud` uses real parallel connections and invocation-scoped cleanup; no project switch, TLS bypass, database reset or public CI credentials.

Stage 0.4 adds owner profiles, moderated publication, catalogue RPCs and private media management to the same pinned project. See [Business profiles](BUSINESS_PROFILES.md) for the current access policies and setup.

Stage 0.3 extends this historical foundation with invitations, private platform administrators, live membership RLS and supported synthetic Auth test accounts. The baseline 16 tables and six fixtures remain; additional records are narrowly guarded. Current authorization and commands: [AUTHENTICATION](AUTHENTICATION.md). See STATUS for verified stage gates.

The founder replaced the former local/Docker architecture with **Supabase Cloud development only**. The designated project is **CPU Clinic / rantelio**, reference **`pdraombytacqqseueuvf`**. The founder clarified the actual display name after the original request called the logical development environment `rantelio-dev`; no project was renamed or created. Production infrastructure is deferred. No Docker, WSL, local Postgres, self-hosted Supabase, `supabase start`, separate backend server or destructive hosted reset is part of this workflow.

## Verified target and connection

The founder supplied the project identity and corrected the ignored `.env.local` endpoint. API hostname and the session-pooler username both match the pinned reference. TLS-verified PostgreSQL inspection found **Postgres 17.12**, no application tables/migration history, zero Auth users and zero Storage buckets/objects before mutation. The initial DDL replay created 16 tables inside a transaction, then rollback restored the empty baseline; the CLI then applied the reviewed migration. No existing data was destroyed.

MCP discovery/project tools became unavailable (`Unknown tool`), and CLI account discovery had no management login. The fallback uses official CLI 3.4.0 hosted database commands and node-postgres over the supplied direct/session-pooler connection. Organization/display-name binding is **founder-confirmed**, not falsely presented as an API metadata lookup. `supabase/development.json` pins that source and reference. An optional scoped management token enables independent metadata/name/organization/health verification. Another project is never selected automatically.

TLS verifies both hostname and certificate chain. The public [Supabase Root 2021 CA](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt) is versioned in `supabase/certs`, SHA256 `700723581420dd1ac98fd7e9ac529f0ef210eadcaf87fc868a3ad7d114c2f3b7`. It is public trust material, not a credential or production resource. No global trust-store change or certificate-verification bypass was made. See [official SSL guidance](https://supabase.com/docs/guides/database/psql). Review CA rotations instead of disabling verification.

## Windows and credentials

Install the pinned Node/npm versions from README and run `npm ci`; CLI 3.4.0, pg 8.23.1 and Supabase JS 2.120.0 are exact development dependencies. No global CLI/login or database server is required. Commands run from the repository root in PowerShell (`npm.cmd` also works if shell policy blocks npm.ps1).

Prefer ignored `.env.rantelio-dev.local` with the server-only placeholders in `.env.example`. The founder-supplied root `.env.local` is supported only when its API URL exactly matches the pin and its `DATABASE_URL` validates the same project. Only those specific Supabase/database fields are mapped; unrelated variables are ignored. Neither file is copied into CLI workspaces, source, logs or app configuration.

`scripts/db-cloud.ts` checks the endpoint, purpose, fixture-only database state and explicit command allowlist. Management metadata is checked if its optional scoped token is supplied; otherwise the explicit founder-confirmed pin is required. Direct or session-pooler URLs must identify the same project; transaction-pooler URLs and local/unrelated endpoints are rejected. CLI processes run from a separate temporary workspace to avoid automatic dotenv loading. Passwords travel in child environment variables, not CLI arguments; privileged connection dumps are suppressed. The password-free remote URL is explicit on every hosted CLI operation. Only schema types and non-secret project binding enter version control. The frontends still use the existing preview adapter and require no database variables.

## Commands

| Command | Behavior |
|---|---|
| `npm run db:migration:new -- descriptive_name` | CLI creates a timestamped migration file; no network/database operation. |
| `npm run db:inspect` | Read-only guarded state check; rejects unexpected tables, non-fixture users/businesses or stored objects. |
| `npm run db:history` | Compare version-controlled and hosted migration history. |
| `npm run db:preview` | Official CLI `db push --dry-run --skip-vault` against the pinned target. |
| `npm run db:replay` | On a confirmed empty development database only: execute migration DDL in a transaction, check 16 tables, roll back and recheck emptiness. Refuses the now-populated database. |
| `npm run db:apply` | Replay first if empty, then apply versioned migrations via official CLI; skip Vault/config/seed side effects. Does not reset or erase an existing database. |
| `npm run db:seed` | Supported Auth Admin fixture creation, followed by idempotent application SQL seed; existing non-fixture identities are never overwritten. |
| `npm run db:types` / `db:types:check` | Generate actual hosted public-schema types or check drift; failed generation preserves the prior file. |
| `npm run test:db` | Execute rollback-only pgTAP through the Docker-free PostgreSQL client. |
| `npm run db:advisors` | Run CLI SQL security/performance advisors; warnings/errors fail the command. |
| `npm run db:verify` | Recheck fixture-only target, SQL suite, migration history, advisors and actual generated-type consistency; no reset. |

For an already initialized project, use inspect/history/preview, then apply reviewed pending migrations if authorized, seed if needed, types and db:verify. **Do not run db:replay on the populated project**: clean replay was verified before initial application. Never bypass that guard, reset the hosted project, apply seed to another project or create paid branches/resources. Every accepted migration is forward-only and must not be edited after application. CLI `supabase/config.jsonc` configures migration files only; it contains no local hosting, hosted config push, credentials or automatic seed.

## Schema and security

Applied migration: `20261130193509_foundation`, with matching local/hosted history. The 16 tables are:

| Group | Tables |
|---|---|
| Identity/catalogue/tenancy | profiles, categories, businesses, business_members |
| Inventory | locations, services, staff |
| Tenant-safe links | staff_services, staff_locations, service_locations |
| Recurring hours | location_hours, staff_hours |
| UTC exceptions | closures, staff_time_off |
| Policy/media | booking_settings, business_media |

UUID PKs, timestamps, indexed FKs, unique constraints and composite business relationships protect references. Update triggers keep creation/record/tenant identity immutable and maintain updated time. Deferred owner checks require an active owner by transaction end. Role/status/locale/category labels, coordinate pairs and policy bounds are constrained. Prices are integer EUR cents (0–100,000,000), durations 1–720 minutes, buffers 0–240 each. Recurring minute-precision local intervals use Sunday=0 to Saturday=6, split overnight hours, and GiST half-open exclusions reject overlap while allowing adjacency. Staff hours require a same-tenant staff-location assignment. Finite ordered exceptions are `timestamptz` instants; recurring scheduling uses Europe/Nicosia. Availability/DST slot resolution and booking concurrency logic remain later stages.

All 16 exposed application tables have enabled/forced RLS and explicit privilege revocation for PUBLIC, anon, authenticated and service_role. There are **no permissive client policies**; even an owner cannot read/write through the app yet. Clients cannot create exposed-schema objects. Private trigger helpers are invoker functions with empty search paths and no client schema/execute grant. No user-editable metadata authorizes any access. Stage 0.3 must add reviewed live-membership/profile permissions; unsafe schedule mutations remain denied until transactional mutations are authorized.

The `business-media` bucket is private, 5 MiB, JPEG/PNG/WebP only. Restrictive object/bucket policies deny client access even if another permissive policy exists. Media keys require `<business_uuid>/<object_uuid>.<safe_image_extension>`. No files or public URLs are seeded. A later upload stage must replace deny guards with owner/live-membership/path and publication-aware rules and validate actual content. This baseline does not claim production upload/auth readiness.

## Synthetic fixtures, types and evidence

The seed contains two fictional draft businesses (Cedar Studio/Orbit Coaching), two separate owners, two customers, four staff, four services, separate assignments/locations/hours/settings and sample UTC exceptions. Application UUIDs and timestamps are fixed; emails are `fictional-1` through `fictional-6@rantelio.invalid`. Auth users with those fixed IDs are created through supported `auth.admin.createUser`, not direct Auth SQL. A trusted synthetic marker prevents collision/overwrite. The Auth service owns its internal identity/hash/timestamp fields; no shared fixture password is supplied or committed. No real emails are sent by the Admin creation call. Seed replay creates no duplicates and does not overwrite existing records. No frontend authentication workflow is enabled.

Actual generated types are in `packages/contracts/src/database.types.ts`, re-exported as types from contracts. They were generated from the applied public schema with the hosted CLI and checked again for drift; they were not manually authored. No private records or credentials are included.

The hosted pgTAP suite passed **125 assertions**, including fixture counts, constraint/tenant references, invalid money/durations/hours, owner integrity, anonymous/authenticated/forged-role denial, function grants and private Storage. Tests explicitly switch to actual `anon`/`authenticated` SQL roles and temporarily widen grants/policies inside a rollback-only transaction to exercise RLS defense in depth. They are not exclusively administrator reads and do not implement Stage 0.3 login/session flows. Initial test assumptions about Auth hash internals and exclusion-vs-FK failure ordering were corrected; no schema alteration was needed. CLI SQL advisors reported **No issues found** at warning/error threshold. This does not claim a full organization/Auth-settings audit, which needs management access.

See STATUS for exact application checks and gate evidence. The known intermittent Stage 0.1 CI issue is founder-deferred; no tests are removed, hidden or disabled. CI retains application checks; hosted credentials/database mutation are not added to untrusted PR CI. Stage 0.3, production resources, deployments and automatic merging remain unauthorized. Historical unexecuted local-runtime preparation is archived under `docs/history` and superseded.

PR CI run 46507160519 passed clean install/full verification, but the existing favorites-reload browser assertion failed (21/22 passed); the unchanged suite passed 22/22 locally. This failure and artifacts are explicitly retained in STATUS under the founder deferral. No green-CI or resolved-flakiness claim is made.
