# Development status

Stage 0.4 is recorded COMPLETE following its local hosted and application acceptance on 2026-12-01. PR #4 merged into main at `efe6ac3`. Stage 0.5 is IN_PROGRESS after its four Stage 0.4 browser prerequisites passed in a clean credential-free production-build test environment. Physical-device checks carry forward to the native pilot gate.

Statuses: NOT_STARTED, IN_PROGRESS, BLOCKED, COMPLETE. Complete only after required checks pass; if a live/device gate is unavailable, mark blocked rather than claiming success. Never skip prerequisites. Record current branch/commit and actual evidence. Do not change next eligible stage until preceding gate is satisfied. On every status change, synchronize the checklist, completion count and next incomplete stage in docs/ROADMAP.md. Only COMPLETE with verified acceptance evidence earns a checked box; keep blocked/in-progress tasks unchecked. Include both files in the implementation commit and push only with founder authorization.

| Stage | Status | Evidence / blocker |
|---|---|---|
| 0.0 | COMPLETE | Clean npm ci; full root verify exit 0 (lint, six-workspace typecheck, 10 unit tests, Next build, Android/iOS/web export, Expo compatibility and doctor 20/20); browser/HTTP startup smoke passed. See evidence below for limitations. |
| 0.1 | COMPLETE | Clean npm ci; full verify exit 0; latest pre-merge: 27 shared unit + 6 native component/router + 22 production-web/mobile-preview browser tests passed; Next production build, Android/iOS/web exports and Expo doctor 20/20. Detailed evidence and device limits below. |
| 0.2 | COMPLETE | Hosted migration 20261130193509/history matched; empty-baseline rollback replay; idempotent seed; 125 SQL assertions; actual generated types/drift; database advisors; 33 unit + 6 native + 22 browser checks and production builds passed. No Docker/reset criterion. |
| 0.3 | COMPLETE | Approved generated-link flow28/28 across Next and Expo; 41 shared +11 native tests, lint/TypeScript and rebuilt Android/iOS/web exports pass; credential scan173 artifacts passes. Prior hosted SQL163, SDK28 and UI15 checks retained. Physical-device gate remains unverified; Favorites regression is founder-deferred. |
| 0.4 | COMPLETE | Applied forward migration; 203 SQL, 54 hosted API/Storage/application, 53 shared/tool, 15 native and 28 browser checks passed. Production builds, advisors, history, type drift and credential scans passed. |
| 0.5 | IN_PROGRESS | Four prerequisite regressions verified resolved in a clean checkout: 28/29 browser tests passed; the sole failure is the unchanged founder-deferred Favorites assertion. Operational implementation/acceptance underway. |
| 0.6 | NOT_STARTED | — |
| 0.7 | NOT_STARTED | — |
| 0.8 | NOT_STARTED | — |
| 0.9 | NOT_STARTED | — |
| 1.0 | NOT_STARTED | — |
| 1.1 | NOT_STARTED | — |
| 1.2 | NOT_STARTED | — |
| 1.3 | NOT_STARTED | — |
| 1.4 | NOT_STARTED | — |
| 1.5 | NOT_STARTED | — |
| 1.6 | NOT_STARTED | — |
| 1.7 | NOT_STARTED | — |
| 1.8 | NOT_STARTED | — |
| 1.9 | NOT_STARTED | — |
| 2.0 | NOT_STARTED | — |

## Stage 0.5 prerequisite audit — 2026-12-01

**Resolved on founder authorization:** A detached clean worktree at the merged baseline, containing only the corrected browser harness/tests, ran pinned Node 24.22.3/npm 11.19.1 `npm ci` (native npm log confirms exit 0), a fresh credential-free production web build (exit 0), then `CI=1 npm run test:e2e`. All four prerequisite tests passed. Final result: **28/29 passed**, with only the unchanged founder-deferred Favorites assertion at `mobile.spec.ts:47` failing. No test was disabled or removed. Added coverage distinguishes profile network failure from a mocked null/not-found response. Test servers reject reuse; Expo dotenv loading is disabled and a fictional public key enables only intercepted requests. Production configuration validation is unchanged. Evidence: `.tools/stage-0.5-clean-{install,build,e2e}.log`. The initial blocked audit below is retained as history; Stage 0.5 now proceeds.

- Working branch: `feat/stage-0.5-services-staff-schedules`, based on fetched `origin/main` at `efe6ac38856654489aaeae48567201dc35651016`. GitHub confirms [PR #4](https://github.com/pavlospetrides/AppointoSaaS/pull/4) merged on 2026-12-01. The main tree and Stage 0.4 head `e0107f96c23348c55c77598b9b310075151b266e` have no file differences.
- Inspected actual GitHub [Actions run 46641173640](https://github.com/pavlospetrides/AppointoSaaS/actions/runs/46641173640), job `142620406906`. `npm ci`, `npm run verify` and Chromium installation passed in that run; `npm run test:e2e` failed: **24 passed, 4 failed**. These are remote results retrieved during this audit, not newly executed local tests.
- Failing tests: `tests/e2e/web.spec.ts:112` (invalid provider link expected the missing-profile heading), and `tests/e2e/business-mobile.spec.ts:12`, `:34`, `:48` (live catalogue retry, canonical live profile, unknown/unpublished profile). Both Favorites tests passed in this run. Their assertions and founder deferral remain unchanged.
- Source inspection shows credential-dependent paths requiring investigation: the web live profile returns an unavailable state without configured Supabase, while the mobile live RPC tests need a configured public client before route mocks can intercept requests. Credential-free CI supplies no such configuration. This is diagnostic evidence, not a verified fix or complete root-cause claim.
- Stopped before Stage 0.5 implementation under AGENTS.md's prohibition on bypassing incomplete prerequisites and the founder's explicit browser-resolution requirement. No operational code, migrations, generated types, hosted records, grants, Storage, publication, availability or booking changes were made. No fresh hosted/application test, advisor, export or credential-scan result is claimed.
- Next action: resolve and verify the four new Stage 0.4 browser regressions with deterministic credential-free test configuration while retaining Favorites assertions, then execute Stage 0.5. No Stage 0.5 implementation PR was pushed at this failed prerequisite gate; no merge or deployment occurred.
- Skills applied: using-superpowers (workflow selection), systematic-debugging (CI logs and source-path investigation), verification-before-completion (evidence and status checks). Other workflow/SQL skills were consulted during initial routing; no database or implementation workflow was executed.

## Stage 0.4 evidence — 2026-12-01

- Branch `feat/stage-0.4-business-profiles` starts from `515344e`, the merge of PR #3 into `main`. Owners can save and resume a business draft, edit public details and their first location, manage logo, cover and gallery images, preview privately, request publication and unpublish. The dashboard supports switching businesses by membership.
- Applied forward migration `20261201073550_business_profiles` to the pinned CPU Clinic / rantelio development project. The bucket remains private. Service-only media writes check live membership and session liveness. The upload path decodes and re-encodes images and tracks abandoned and replaced objects. Public media delivery checks current publication eligibility and uses no-store responses. The controlled seed published Fictional Cedar Studio with verification state `unverified`.
- `npm run db:verify` passed 203 hosted SQL assertions, all five migration history entries, SQL advisors and generated TypeScript drift checks. The guarded media cleanup command ran successfully. `npm run test:business:cloud` passed 52 hosted API, Storage and browser assertions, including dashboard save and reload, tenant denial, private preview, publication transitions, invalid content, image replacement and removal, and Next.js and Expo rendering. Test fixtures and Storage objects were cleaned by invocation. Hosted auth checks passed 28 SDK and 15 application assertions.
- Final resumed `npm run verify` passed lint, TypeScript, 53 shared/tool tests, 15 native tests, production Next.js build and Android/iOS/web exports, Expo version compatibility and Doctor 20/20. The credential scan passed across 176 public build artifacts and all 69 staged implementation files.
- The final hosted suite passed 54/54, adding manager workspace access and owner-edit rejection to the earlier 52/52 evidence. It verified real database-backed profiles and approved media on both Next.js and Expo. Both invocation-owned accounts, businesses and Storage prefixes were cleaned. The guarded cleanup queue was empty.
- Final browser regressions passed 15/15 web and 13/13 mobile, retaining the Favorites assertions. An initial mobile run encountered a Metro unknown-module error after export; restarting Metro resolved it. A missing ignored Expo media URL was configured and the live-media check passed on rerun.
- Final review corrected description completion validation, manager/staff workspace access, existing-location form validation, stale mobile filter results and native image caching. Applied migrations were preserved. Logs are retained locally under `.tools/stage-0.4-*`. Completion advances ROADMAP to 5/21.
- One location is editable in the owner UI. Publication decisions use a trusted SQL operation. Service, staff, scheduling and booking management remain gated. Expo live routes were exercised in the browser runtime. Physical Android and iOS device checks remain a native pilot gate.
- Skills used include Supabase and Postgres best practices for Cloud authorization and SQL, the installed Expo data-fetching skill for request state, and the Superpowers skills for planning, test-first development, review and verification. Tests retain the founder-deferred Favorites assertion.

## Evidence log template
- Stage / date / branch / commit (or working tree if uncommitted):
- Scope and changed files:
- Commands executed and results (include counts, exit codes where available):
- Device/environment checks and skipped reasons:
- Migrations, config and rollback implications:
- Known defects and risks:
- Decision changes (link RESEARCH.md):
- Gate status / next eligible stage:

## Open founder decisions
Domain, pilot consent and business participants, exact provider plans, pricing, privacy/legal review, app store accounts/IDs. Product name Rantelio is officially selected (RESEARCH D15). Do not block local foundation for unrelated later decisions.

## Stage 0.2 Cloud development evidence — 2026-11-30

- Founder architecture decision supersedes all former local/Docker requirements. Latest target clarification is **CPU Clinic / rantelio**, ref **pdraombytacqqseueuvf**, logical development purpose. No project rename/creation. Stage 0.1 prerequisite verified merged in main at `3d0d0e2e101cf147997e4ae9c41f6d8dbc82ae7f`. Work is on dedicated `feat/stage-0.2-cloud-database`, based on that merge. This evidence accompanies the Stage 0.2 implementation commit/PR for founder review; no automatic merge or Stage 0.3.
- Initial MCP discovery exposed unrelated TrustPay projects; none was selected for schema access or mutation. MCP tools subsequently returned **Unknown tool**; CLI account discovery lacked management login. The founder corrected the ignored environment to the designated endpoint. API hostname and session-pooler username matched the exact reference; organization/name binding is founder-confirmed, not misrepresented as independently retrieved API metadata. Official CLI hosted SQL commands and node-postgres were used instead. No TrustPay, production or unrelated schema/data was queried or changed.
- TLS initially rejected the provider's self-signed CA chain. Downloaded the public Supabase root certificate over verified HTTPS, checked its CA identity/expiry and recorded SHA256 `700723581420dd1ac98fd7e9ac529f0ef210eadcaf87fc868a3ad7d114c2f3b7`. Versioned public trust material, kept full chain/hostname verification, and did not modify global trust or bypass TLS. No credentials were printed, committed, copied into frontend variables or passed as CLI password arguments.
- Read-only baseline proof: Postgres **17.12**, no application tables/migration history, **0 Auth users, 0 Storage buckets, 0 objects**. Rollback-only replay created exactly **16** public tables and returned to **0** after rollback; repeated before actual apply. No destructive remote reset/drop or existing-data deletion occurred.

### Applied schema, seed and security

- Official CLI applied **20261130193509_foundation**. Hosted/local version and name match; `db:verify` explicitly asserts the full migration history, not just CLI success. The 16 tables cover profiles/categories/businesses/memberships, locations/services/staff, three tenant-safe assignment tables, location/staff hours, closures/time off, booking settings and business media. UUID PKs, composite tenant FKs, FK indexes, checks, timestamps, immutable tenant/identity triggers, interval exclusions and deferred active-owner integrity are in the applied SQL.
- All application tables enable/force RLS and explicitly revoke client/service-role table grants. No permissive app policies; private helpers are invoker functions with empty search paths and no client execution. Public/private data and direct schedule mutations remain denied. Private `business-media` bucket has 5 MiB/JPEG/PNG/WebP foundations and restrictive client-deny object/bucket policies. No uploaded files. Membership/profile permissions, uploads, auth workflows, publication, availability and bookings remain later stages.
- Supported **Auth Admin createUser** created six fixed-ID, marked fictional accounts with reserved `.invalid` emails and email identities. Auth service owns its internal hashes/timestamps; no shared fixture password was supplied or committed. No direct auth.users inserts. Application seed has fixed IDs/timestamps, two unrelated draft businesses/separate owners, two customers, four staff, four services, separate locations/assignments/schedules/settings and UTC exceptions. Seed run **twice** without duplicate records or overwrite. Existing GUI preview adapter is untouched.
- Actual hosted public-schema types generated by the official CLI into `packages/contracts/src/database.types.ts`, re-exported as types. Repeated generation/drift check passes. No manually invented generated types or frontend database integration.

### Actual commands / verification

| Command/check | Result |
|---|---|
| Pinned dependencies | CLI **3.4.0**, pg / types **8.23.1**, Supabase JS **2.120.0**, Node **24.22.3**, npm **11.19.1**. Cloud tooling install exit 0; 28 packages added / 1,465 audited. Existing **22 moderate**, zero high/critical; no forced audit fixes. |
| `db:inspect`, `db:history`, `db:preview`, initial rollback DDL replay, `db:apply` | Exit 0; explicit pinned target, empty baseline preserved by dry run/replay, then one reviewed migration applied with matching history. No Docker/local stack. |
| `db:seed` twice | Exit 0; supported Auth and idempotent SQL fixture creation, exact expected counts retained. |
| `test:db`, final `db:verify` | **125/125** actual pgTAP assertions passed using admin/anon/authenticated SQL roles, rollback-only grants/policies/fixtures. Covers seeds, tenant FKs, role forgery, unauthorized reads/writes, schedule/price/duration/owner constraints and Storage. |
| Initial SQL test correction | First run: **123 passed / 2 failed**. Removed an invalid assumption about server-managed Auth password hashes and isolated the FK fixture from an earlier exclusion violation. Final suite passes; no schema constraints relaxed or migration rewritten after apply. |
| `db:types`, `db:types:check` | Exit 0, actual hosted generation and consistency verified. |
| `db:advisors` / final `db:verify` | Official CLI **SQL security/performance** advisors: **No issues found** at warning/error threshold, `--fail-on warn`. Management-level organization/Auth-settings advisories are not claimed with unavailable MCP/account access. |
| `npm run verify` | Exit 0: ESLint, strict tooling/eight-workspace TypeScript, **33/33** unit/tooling tests, **6/6** native tests, production Next build (**24** routes), Android/iOS exports (~**2.7 MB** each), Expo web (**51** routes), SDK compatibility and doctor **20/20**. |
| Final tooling/history/cache-guard checks | ESLint scripts, tooling TypeScript, **34/34** unit tests and final hosted db:verify pass. The added guard rejects stale cached migrations removed from the review tree. |
| `npm run test:e2e` | Exit 0, **22/22** unchanged production-web/mobile-preview browser checks, 1.0 minute. Branding/navigation/translations/themes and tests preserved. |
| Hosted PR CI on `52c7497` | [Run 46507160519](https://github.com/pavlospetrides/AppointoSaaS/actions/runs/46507160519): clean install and full `npm run verify` **passed**; browser suite **21 passed / 1 failed**. Existing mobile favorites test (`tests/e2e/mobile.spec.ts:47`) did not find `Your favourites start here` within 5 seconds after reload. [Failure artifacts](https://github.com/pavlospetrides/AppointoSaaS/actions/runs/46507160519/artifacts/15420673635) retained. This is recorded within the founder-deferred Stage 0.1 GUI/CI scope, without claiming a root cause or green CI; no GUI/test/workflow change or manual rerun. |
| Scope/credential/whitespace checks | No application GUI/design-token/i18n/preview changes, ignored secret files retained, no privileged credentials in source; `git diff --check` passes. |

### Files, risks and gate

- Canonical AGENTS/README/ARCHITECTURE/DATABASE/SECURITY/RESEARCH/ROADMAP/STATUS/prompts reflect the Cloud decision. [CLOUD_DATABASE.md](CLOUD_DATABASE.md) documents exact schema/permissions, Windows/secure setup and root management commands. `scripts/db-cloud.ts` / tests replace local/reset tooling; `supabase/development.json` pins the founder-confirmed reference; CLI config contains migration settings only. Public CA and provenance are under `supabase/certs`. Previous local preparation remains in this historical ledger and `docs/history/2026-11-30-local-database-draft.md`.
- The known intermittent Stage 0.1 CI/browser issue is **founder-deferred**, with no root cause invented and no test disabled/retried/masked or unrelated GUI repair. The passing current browser run does not claim that intermittent issue fixed. Existing 22 moderate dependency findings, future auth/tenant-access integration, full management-level security settings, device/distribution and production gates remain explicit limitations.
- Hosted browser failure above is unresolved/deferred; Stage 0.2 completion is based on verified Cloud/database acceptance and application checks under the founder's explicit GUI-issue deferral. It is not a claim that all GitHub checks are green. Any subsequent documentation push starts normal CI automatically; its result must not be inferred or used to erase this failure record.
- No destructive hosted reset, Docker, WSL, local Postgres/server, paid resource creation, production infrastructure, application deployment or Stage 0.3 implementation. Only the authorized development project's migration/synthetic seed/test operations were applied.
- Skills: Supabase for hosted CLI/Auth/Storage/security and Supabase Postgres Best Practices for relational constraints/FK indexes/RLS. Reused the focused references; no frontend/design/unrelated skill loaded.
- Logs: ignored `.tools/stage-0.2-cloud-{preflight.json,apply.log,seed.log,test.log,types.log,verify.log,advisors.log,app-verify.log,e2e.log}`. Hosted SQL checks were performed from this session; public application CI contains no hosted credentials or implicit DB mutation. PR/check results are visible on the dedicated review PR after push, not inferred from local results.
- Gate: **Stage 0.2 COMPLETE** under the founder-authorized Cloud specification. ROADMAP synchronized to **3/21**. Next incomplete: **0.3 NOT_STARTED, not authorized**. Stop after the Stage 0.2 PR/report; do not merge.

## Historical Stage 0.2 local preparation — superseded by Cloud decision

- Authorization: founder requested Stage 0.2 only and later explicitly instructed **skip Docker**. PR #1 is merged (`merged: true`, merge `3d0d0e2e101cf147997e4ae9c41f6d8dbc82ae7f`); local `main` and `origin/main` matched at that commit before creating `feat/stage-0.2-local-database`. Current changes are uncommitted on that dedicated branch; no push, new PR, merge or remote database action performed.
- Known intermittent Stage 0.1 CI/browser failure is **deferred by the founder**. No exact failure signature/run was supplied for this deferral. No GUI redesign, test suppression, retry masking or unrelated GUI repair was attempted. Existing Rantelio app/preview/design-token/localization files and browser/native tests are unchanged.
- Local environment: Windows/PowerShell, pinned Node 24.22.3/npm 11.19.1. `docker` was not on PATH, the standard Docker Desktop executable was absent, and WSL listed no distribution. Docker installation/start and further Docker checks were skipped after founder steering. Official Supabase native-runtime requirements exclude Windows; no experimental runtime or alternative system dependency was installed. This is a real database-acceptance blocker, not a passing database test.
- Skills used: Supabase for local CLI/configuration/security; Supabase Postgres Best Practices with focused RLS, foreign-key-index and constraint references. No frontend/design or unrelated skill loaded.
- The supplied root `.env.local` contains a non-local database/API endpoint. Inspected variable names and local/non-local classification only; values were not printed. File remains ignored and untouched. Direct CLI initialization revealed automatic dotenv parsing; local commands now run in a separate temporary workspace with inherited credentials removed. No hosted account/project/schema was queried or changed.

### Prepared scope / files

- `package.json`/lockfile: exact dev-only Supabase CLI **3.4.0**, local start/stop/reset/new-migration/type-generation/type-check/SQL-test/full-database-verification/config-check commands. `scripts/db-local.ts` rejects forwarded remote flags, isolates configuration/SQL from credentials, refuses stale cached SQL, suppresses privileged connection dumps and preserves types on failed generation. Four new unit tests verify this boundary. Root Vitest/tooling TS/lint include these scripts.
- `supabase/config.jsonc`: `rantelio-local`, Postgres 17 target, public API schema only, automatic object grants disabled, local ports, migrations/seed enabled, private Storage enabled, local email capture and disabled signup/providers. No remotes or secrets.
- CLI-created draft `supabase/migrations/20261130193509_foundation.sql`: **16** foundational tables, UUID/FK/composite tenant relationships, FK indexes, immutable identities and timestamps, integer EUR cents/duration/buffer checks, recurring-hour exclusions, UTC exceptions, booking-setting bounds, deferred active-owner integrity, deny-by-default RLS/grants and private image bucket/policies. No appointments, availability/booking RPCs, auth/onboarding flows or later-stage tables.
- `supabase/seed.sql`: fixed fictional UUIDs/timestamps; two unrelated draft businesses with separate owners, two customers, four staff, four services, separate assignments/schedules/settings and UTC exceptions. Six reserved-email Auth/profile records have no login password/identity. No GUI adapter integration or production fallback.
- `supabase/tests/foundation.test.sql`: rollback-only pgTAP seed/schema, FK, tenant, price/duration/schedule/owner, privileges/RLS, forged-role and Storage-negative tests. **Authored but not run.** Deliberately widened test grants/policies are transaction-local and roll back.
- `.env.example`, README and [historical local draft](history/2026-11-30-local-database-draft.md): Windows/runtime limitations, schema/security design, local commands and generation/replay gates. RESEARCH D20–D23 records CLI/config/security and founder runtime decisions. ROADMAP remains unchecked at **2/21** complete.

### Actual verification

| Check | Result |
|---|---|
| `npm install --save-dev --save-exact supabase@3.4.0 --no-fund` | Exit 0; 8 packages added / 1,437 audited. Existing **22 moderate**, zero high/critical; no forced audit changes. |
| CLI `--version`, relevant `--help`, `npm run db:migration:new -- foundation` | CLI 3.4.0 confirmed; local reset/test/advisors/gen-type options discovered; timestamped draft migration created successfully without a database. |
| `npm run db:config:check` | Exit 0, including final `api.auto_expose_new_tables: false`; no runtime or remote connection used. |
| `npm run verify` | Exit 0: lint, tooling/eight-workspace TypeScript, **31/31** shared/tooling unit tests, **6/6** native tests, production Next build (**24** routes), Android/iOS exports (~**2.7 MB** each), Expo web export (**51** routes), dependency compatibility and doctor **20/20**. |
| Final targeted tooling checks | ESLint scripts, tooling TypeScript and **31/31** unit tests pass after the local runner's advisor fail-on-warning change. |
| `npm run test:e2e` | Exit 0; all **22/22** existing production-web/mobile-preview browser checks pass (1.2 minutes). No test changes or flaky-GUI fixes. This passing run does not resolve the founder-deferred intermittent CI issue. |
| `git diff --check`; GUI scope/secret-file checks | Pass; no app/GUI/shared-preview/design-token/i18n changes; `.env.local` is ignored. Unrelated `.agents/**` and `skills-lock.json` preserved. |
| Clean database start/reset/replay, seed integrity, actual constraints/RLS/grants/Storage tests, local advisors, generated TS types/drift | **NOT RUN / BLOCKED**: no available supported local runtime; Docker skipped as instructed. No generated database type file was fabricated. Application typechecking does not verify database types or SQL behavior. |

Logs: ignored `.tools/stage-0.2-install.log`, `stage-0.2-verify.log`, `stage-0.2-e2e.log`. Draft PR description prepared in ignored `.tools/stage-0.2-pr.md`; implementation remains local for review. No new hosted CI run is claimed for these unpushed changes; existing workflow/tests are retained, and database CI is not represented as configured/green before local acceptance.

Gate: **Stage 0.2 BLOCKED, not COMPLETE**. Supply an authorized supported local runtime, run clean replay/SQL tests/advisors, generate and check real database types, fix any discovered schema/security issues and record the results before completion. ROADMAP stays **2/21**; next incomplete stage **0.2**. Do not start Stage 0.3. No deployment, publication, production or hosted Supabase changes.

## Stage 0.1 evidence — 2026-11-30

- Authorization: Stage 0.1 GUI plus official Rantelio rebranding, resumed from the existing implementation without regeneration. Implementation was committed as `c24b154b9bff63df9ba946b99d9bb63c34dc8253` on `feat/rantelio-stage-0.1`, based on `49991d41b5d14470bd947887b5d39dfbebb66578`, and pushed with founder authorization in [PR #1](https://github.com/pavlospetrides/AppointoSaaS/pull/1). Repository name and visibility unchanged. PR #1 was subsequently merged into main as `3d0d0e2e101cf147997e4ae9c41f6d8dbc82ae7f` before Stage 0.2 began.
- Environment: Windows/PowerShell, pinned Node **24.22.3** and npm **11.19.1**, portable Node prepended to PATH. Final browser run used installed Chrome (`PLAYWRIGHT_CHANNEL=chrome`) and `CI=1` to test the production Next server. Telemetry disabled.

### Scope and changed files

- Root manifests/lockfile, eight workspace manifests/imports, Expo identity/config/icon, Next metadata/icon, environment examples, CI, AGENTS, README and active specifications/prompts now use Rantelio. Original SVG wordmarks/icon live in `assets/brand`; visual rules in [BRAND.md](BRAND.md), naming decision and image sources in [RESEARCH.md](RESEARCH.md), D15–D19. Historical Stage 0.0 records and Git history preserved.
- `packages/design-tokens`, `packages/i18n` and `packages/preview`: accessible ivory/ink/cobalt light and dark palettes, shared icon paths and spacing, centralized Greek/English strings, EUR/Europe/Nicosia formatting, explicitly synthetic cross-category providers and pure preview filtering/selection contracts.
- `apps/mobile/app` and `apps/mobile/src`: Home, Explore/search/categories/filters, business profiles, service/staff/date/time/review flow, AI interface, upcoming/past appointment details, favorites, profile/settings, login/register/recovery, support/privacy and safe missing-route screens. Functional Expo Router navigation and back behavior; shared platform components and session-only preview preferences.
- `apps/web/app` and `apps/web/src`: public landing/discovery/favorites/business booking/auth foundations; business overview, day/week calendar, service/staff/customer management shells, profile/settings/analytics and platform admin. Responsive reusable UI, bilingual metadata and state previews. Management/auth/booking actions never claim a real success; no database or later-stage business logic.
- Tooling/tests: Playwright configuration and `tests/e2e`, native component/router tests, shared preview/locale/contrast tests, strict tooling TS configuration and expanded verification/CI scripts. Unrelated `.agents/skills/**` and `skills-lock.json` preserved untouched.

### Commands and actual results

| Command / check | Verified result |
|---|---|
| `npm ci --no-fund` | Exit 0; final clean lockfile installation, 1,414 installed / 1,429 audited. |
| `npm run verify` | Final exit 0 after the last Greek tab-caption correction: ESLint zero warnings; strict tooling/eight-workspace TypeScript; all tests, builds, SDK compatibility and doctor below. |
| `npm test` / native Jest (within verify) | **24/24** shared unit tests and **6/6** native component/router tests pass. Includes original monetary tests, decimal-comma filters, locale parity, contrast, selection invalidation, disabled/error/loading/empty states, actual route progression/back and incomplete direct review. |
| `npm run build:web` (within verify) | Production Next build passes; **24** generated/static routes. |
| `npm run build:mobile` (within verify) | Android and iOS Hermes exports pass (about **2.7 MB** each); Expo web export passes, **51** static routes / **24** web bundles. No signed APK/IPA claimed. |
| `npm run check:mobile`, `npm run doctor:mobile` (within verify) | SDK dependencies up to date; **20/20** Expo checks pass. |
| `npm run test:e2e` | Final exit 0, **20/20** production-web/mobile-browser-preview tests, 53.2 seconds. Routes/back/direct URLs, filters, uncommitted review, session favorites, disabled auth/management, recovery states, Greek/English, light/dark and automated accessibility checks pass. Web widths 320/390/430/768/1440; mobile preview 320/390/430/768. |
| Branding / whitespace | Active application/package/config/prompt branding scan: **zero** Appointo matches. Only intentional historical mentions remain in this ledger and RESEARCH. `git diff --check` passes. |

Final verification logs are local ignored `.tools/stage-0.1-verify.log` and `.tools/stage-0.1-e2e-final.log`; browser screenshots/traces are ignored local artifacts. Hosted Ubuntu [run 46489693177](https://github.com/pavlospetrides/AppointoSaaS/actions/runs/46489693177) for initial PR commit `c24b154` completed successfully: clean install, full verification, Chromium installation and browser tests. See the pre-merge follow-up below for subsequent commit verification.

### Review, limitations and gate

- Independent review corrections verified: decimal price handling, city-consistent discovery, narrow-header login access, control-border contrast, review address, seven-day calendar, touch targets and Greek small-screen tab caption. Earlier export hydration and button-background regressions were fixed and covered by final browser checks. Landing design lint passed; restrained static imagery and ivory palette are documented design choices.
- Skills applied where relevant: Expo Router and Native UI, design-taste-frontend, focused test/review/verification workflows; no unrelated skill reload on resume.
- Dependency audit: **22 moderate, zero high/critical** findings; audit is not represented as passing. Remaining upstream development/build chains and ESLint 9 deprecation require a compatible future upgrade rather than forced SDK downgrade/major overrides. Optional watcher install-script warning did not prevent verification or exports.
- Physical Android/iPhone, OS custom-scheme launch, native screen-reader and signed distribution checks were unavailable and are **not claimed**. This stage's local GUI gate uses actual native component/Router rendering plus browser direct-route/back/accessibility and responsive checks. These do not replace later physical-device, hosted CI or distribution gates.
- All data and appointments are synthetic; favorites/preferences are session-only. No real authentication, bookings, AI API calls, database changes, deployment, application publication or remote resource creation.
- Gate: **Stage 0.1 COMPLETE**, required local GUI acceptance verified; Stage 0.0 checks preserved. ROADMAP synchronized to **2/21**. Next eligible: **0.2, NOT_STARTED, not authorized**. Stop here.

### PR #1 focused pre-merge follow-up — 2026-11-30

- Founder authorized a focused fix, commit and push to existing `feat/rantelio-stage-0.1`, parent `c24b154`; PR stays open and unmerged. This record accompanies that follow-up commit. The original Stage 0.1 commit/remote statements above now reflect the actual pushed PR; Stage 0.0 statements identify their historical collection period.
- Shared `findProviderResults` derives each result's starting price from exactly the services matching the current query/budget. Mobile and web cards and price sorting consume that same value. Normal provider starting prices remain on unfiltered discovery, Home, favorites and business profiles. Inventory, branding, GUI and navigation preserved.
- Added three shared regressions and one browser regression per platform: colour search shows Forma's EUR 65 matching service rather than its unrelated EUR 15 haircut; query `co` sorts Paws/Luma/Forma at EUR 12/25/65; clearing the query restores provider prices/order. Shared tests also cover Greek search, budget boundaries and category/city/name-only queries. Initial RED: 3 failed / 24 passed; final GREEN: **27/27** shared and **6/6** native tests.
- `npm run verify`: **exit 0**, lint, strict TypeScript, unit/native suites, production Next build, Android/iOS/web exports, SDK compatibility and Expo doctor **20/20**. `npm run test:e2e`: **exit 0**, **22/22** in 55.5 seconds, production Next started explicitly via `npm run start:web` and existing Expo browser preview reused. Initial browser startup stopped on occupied port 8081; rerun reused that server without changing application/test configuration or stopping the existing preview. Logs: ignored `.tools/pre-merge-verify.log` / `.tools/pre-merge-e2e.log`. `git diff --check` passes.
- Existing hosted PR [run 46489693177](https://github.com/pavlospetrides/AppointoSaaS/actions/runs/46489693177) is **successful**, including clean install, full verification and browser checks; no workflow failure needed a code/config fix. The pushed follow-up triggers fresh checks visible on PR #1; their result is separate from the verified parent run.
- Reviewed **22 moderate** affected package nodes across two underlying advisories; **20** remain in `npm audit --omit=dev`, **2** are development-only. Expo fingerprint is production-installed build tooling; optional testing peers retain Jest/coverage chains in the production graph. Full classification, advisory links, registry review and compatible-fix assessment: [DEPENDENCY-AUDIT.md](DEPENDENCY-AUDIT.md). Both audits still report **zero high/critical**. Safe audit dry-run still reports 22; no compatible advisory-removing update found, so no dependency churn, overrides, forced fixes or Expo downgrade applied.
- Stage 0.1 remains COMPLETE / ROADMAP **2/21**. No additional skills loaded for this routine focused fix. Stage 0.2 remains NOT_STARTED and unauthorized; no database, deployment, merge or release actions.

## Stage 0.0 evidence — 2026-11-30

- Authorization: founder explicitly requested Stage 0.0 only. Read AGENTS, README, PRODUCT, ARCHITECTURE, DATABASE, AI, SECURITY, RESEARCH, ROADMAP, STATUS and all stage prompts before implementation.
- Environment: Windows 11 (`Windows_NT 10.0.26200`), PowerShell; branch `main`, initial base commit `262ae333706c64c7a098ddfe5d16d616ee4e4782`. Concurrent founder documentation commits advanced HEAD to `0397d7eed2e8df3d3f7dbec96e61f4375799a886`; reread and preserved those instructions, including roadmap synchronization. This Stage 0.0 evidence was originally recorded before commit; the implementation was subsequently committed and pushed with founder authorization as `49991d41b5d14470bd947887b5d39dfbebb66578`.
- Node **24.22.3 LTS**, npm **11.19.1**. Local commands prepended `.tools/node-v24.22.3-win-x64` to PATH. Portable archive SHA256 matched the official release manifest; system Node was not replaced. Expo/Next telemetry disabled. Removed the harness's conflicting NO_COLOR variable for the final verification run.
- Versions: Expo **58.1.0** (SDK **58**), Expo Router **58.0.33**, React Native **0.88.1**, React/React DOM **19.3.0**, Next **16.4.6**, TypeScript **6.0.3**, ESLint **9.39.5**, typescript-eslint **8.74.0**, Vitest **5.1.2**, Zod **4.6.7**, Tailwind/PostCSS **4.3.5**. Exact direct pins plus one root npm lockfile. Rationale and primary sources: RESEARCH D10–D14.

### Scope and files

- Root tooling: `package.json`, `package-lock.json`, `.npmrc`, `.node-version`, `.nvmrc`, `.gitignore`, `.env.example`, `tsconfig.base.json`, `eslint.config.mjs`, `vitest.config.ts`, `.github/workflows/ci.yml`.
- `apps/mobile`: manifest, package/TS/ESLint configuration, Expo environment declaration and only `_layout.tsx`/`index.tsx` routes.
- `apps/web`: package/TS/Next/ESLint/PostCSS configuration, minimal root layout/page/CSS; version-matched `AGENTS.md` generated by Next. Generated `next-env.d.ts` is ignored and recreated by `next typegen`.
- `packages/contracts`, `domain`, `design-tokens`, `api-client`: source-only private workspace shells with per-package manifests/TS configs; integer-cent boundary and tests, presentation constants, minimal tokens and API result types. No backend transport or scheduler.
- Documentation: README Windows/LAN/run/check instructions, RESEARCH decisions, STATUS evidence, synchronized ROADMAP and `docs/superpowers/plans/2026-11-30-stage-0.0.md`.
- Unrelated `.agents/skills/**` and `skills-lock.json` appeared concurrently during the session; not created or modified by this implementation and preserved.

### Commands and actual results

| Command / check | Result |
|---|---|
| `npm install --no-audit --no-fund` | Exit 0; initial lockfile generation/install, 832 packages. |
| `npm test` before monetary validation | Expected RED: 3 failed / 7 passed; negative, fractional and unsafe integer cents were accepted by the initial number-only schema. |
| `npm test` after validation | Exit 0; 1 file, 10/10 tests pass. No mocks. |
| `npm run lint` | Initial failure: anonymous PostCSS config export warning. Fixed with named binding; final exit 0, zero warnings on root config and six workspaces. |
| `npm ci --no-fund` | Exit 0; clean reinstall from lockfile, 831 packages installed / 844 audited. Warnings recorded below. |
| `npm run verify` after clean install | Exit 0: lint, strict typecheck, unit tests, both builds, SDK compatibility and doctor all passed in sequence. Previous `.next` moved into ignored `.tools` first to check fresh type generation. |
| `npm run typecheck` | Exit 0 across six workspaces; web runs `next typegen && tsc --noEmit`. Repeated successfully after Expo's first-start TS include normalization. |
| `npm run build:web` (also inside verify) | Exit 0; Next Turbopack production compilation/typechecking/static generation; `/` and `/_not-found`. |
| `npm run build:mobile` (also inside verify) | Exit 0; Android 2.4 MB and iOS 2.5 MB Hermes bundles, web JS and static `/`, `/_sitemap`, `/+not-found` exported to ignored `apps/mobile/dist`. No APK/IPA or signed native build claimed. |
| `npm run check:mobile` | Exit 0; dependencies up to date against SDK 58. |
| `npm run doctor:mobile` | Exit 0; **20/20 checks passed**, no issues detected. |
| `npm run dev:web`, `npm run dev:mobile:web` | Both booted. HTTP 200 and “Appointo foundation” at ports 3000/8081; actual Chrome accessibility snapshots show correct web/mobile messages, EUR and Europe/Nicosia. |
| `npm run start:web`, `npm run dev:mobile` | Production Next and explicit LAN Expo startup passed. `Invoke-WebRequest` returned HTTP 200 for production `/` and Android Expo manifest (header `expo-platform: android`, Accept `application/expo+json`); manifest has SDK 58.0.0 and a native bundle URL. |
| `npm audit --json` | Exit 1; 3 moderate findings in one Expo fingerprint/minimatch chain; **0 high, 0 critical**. Not represented as a passing audit. |
| `git diff --check`, `git check-ignore` | Passed; environment/build/cache/tool files and generated Next declaration excluded. |

The PowerShell manifest check decodes application/expo+json bytes as UTF-8 before parsing. A first attempt treated that response as text and was corrected; this was a smoke-script issue, not an app failure. Expo's first browser compilation exceeded the browser tool's initial 10-second navigation timeout; retry rendered successfully. Browsers request an unconfigured favicon (404); product branding/assets belong to later GUI work. No application runtime exception observed.

### Review, limitations and gate

- Independent read-only review found no Critical/Important issues. Addressed both Minor findings: ignore regenerated Next declaration; print CI server log tails on failure.
- Known tooling limitations: ESLint 9 upstream deprecation while current framework plugin peers exclude 10; three moderate audit findings from build-time Expo fingerprint glob processing. Do not force the suggested SDK downgrade. See RESEARCH for advisory and follow-up.
- CI workflow added with read-only permissions, no secrets/deployment; hosted execution was not run during Stage 0.0 evidence collection. The subsequent PR #1 hosted result is recorded in Stage 0.1 above.
- Browser + manifest smoke and Android/iOS exports satisfy Stage 0.0's local foundation gate. **No physical Android/iPhone, iOS simulator, signed native build or phone-to-LAN test performed**. These remain later device/distribution gates; no production readiness claimed.
- No Supabase project/client, Docker setup, migrations, database writes, AI calls, provider credentials, paid services or releases. Both routes state booking is unavailable; no fixture inventory or success paths.
- Gate: **Stage 0.0 COMPLETE**. Next eligible: **0.1, NOT_STARTED and not authorized**. ROADMAP synchronized to 1/21 complete. Stop here; founder controls implementation commit/push.


## Stage 0.3 initial evidence — 2026-12-01 (historical blocked gate, superseded below)

- Branch: `feat/stage-0.3-auth-sessions`, based on merged PR #2/main `63742ce`. This entry records implementation working-tree verification, not a merged or completed stage.
- Scope: existing mobile/web account screens now call real development Auth; secure native chunk storage, PKCE/deep-link callbacks, AppState refresh, server-managed HttpOnly SSR cookies, protected account/owner/admin routes, profile trigger and owner draft entry, live multi-tenant roles, invitation creation/redemption/revocation. GUI design, navigation, branding and synthetic inventory adapter preserved. `/preview/admin` retains public synthetic administration; `/admin` requires live trusted admin status.
- New applied migrations: `20261130230930_authentication_roles_invitations`, `20261130234103_authentication_session_liveness`, `20261130234556_deferred_owner_constraint_authority`. Existing Stage 0.2 migration untouched. Hosted/local history matches all four migrations. `db:types` and `db:types:check` passed against the actual hosted schema.
- `npm run db:verify`: 34 authentication +129 foundation assertions passed (163 total); all fixture/grant changes rolled back; history matched; available CLI advisors reported no issues. Direct scheduling writes, anonymous/private reads and private Storage remain denied.
- `npm run test:auth:cloud`: 28 actual hosted assertions passed: enabled email confirmation, supported confirmed synthetic fixture setup, password login, forged-role rejection, own-profile/two-tenant isolation, independent roles in two businesses, concurrent/single-use/wrong-recipient invitations, manager/staff role bounds, immediate membership/admin revocation, actual SDK restoration using the shared secure adapter, refresh rotation, actual expired-session rejection, shared secure-adapter buffer cleanup and stale logged-out JWT rejection. Five invocation-owned accounts and their guarded draft businesses cleaned afterward. These confirmed fixtures do not prove signup/verification/recovery.
- `npm run test:auth:web`: the web portion passed 11 assertions for hosted UI login, HttpOnly/SameSite cookies, no script-readable session cookie, reload restoration, server tenant/admin rejection, CSRF, recovery-proof rejection, owner entry and logout. The Expo-browser portion subsequently passed 4 assertions for anonymous guard, actual UI login, reload restoration and logout. Runs disable traces/screenshots/saved sessions and clean their invocation-owned account. These are browser/SDK checks, not a physical-device Keychain test.
- Shared/tool unit suite: 40 passed. Native component/router/auth suite: 9 passed after fixing a sign-in validation/navigation race; its regression also rejects late restoration after sign-out. Secure-storage tests include Unicode/large sessions, interrupted writes, parallel refresh writes and incomplete manifests.
- Full browser regression rerun: **21/22 passed**. Only `tests/e2e/mobile.spec.ts:47` failed at the existing favorites-after-reload assertion. This is the explicitly founder-deferred Stage 0.1 defect; no test disabled, retry added or favorites code changed. Earlier first-pass failures included an obsolete disabled-auth expectation (updated for authorized real auth) and a development reload during a viewport test; the stable rerun passed all 12 web tests.
- Production verification: see final command result appended after the final run. Earlier full root `verify` passed (lint, TypeScript, 40 unit, 8 then-current native tests, production web build, Android/iOS/web exports, Expo compatibility and doctor20/20). A final run includes the ninth native regression. Credential scan passed173 public artifacts before the final rebuild; exact private credentials were absent from all files including Hermes binaries. A broad text regex initially mistook concatenated Hermes SDK literals for a token; the corrected scanner still checks exact secret bytes in every artifact.
- No real SMTP delivery, physical Android/iOS restart/Keychain or native screen-reader result is claimed. Generated-link signup/verification/password-recovery test `scripts/auth-email.ts` is prepared but **not run**: the founder-approved email-flow choice is still pending. No email confirmation toggle, remote redirect/SMTP change, Docker, hosted reset, production resource, deployment or Stage 0.4 work occurred.
- Skills reused: Supabase for Auth/SSR/security; Supabase Postgres Best Practices (only narrow security/constraint/index references) for RLS and transactional invitations; Expo Router for auth routes/callbacks. No redesign/frontend/branding skills loaded for this stage.
- Gate: **BLOCKED, not COMPLETE** until the email flow is explicitly approved and its actual acceptance checks pass. ROADMAP remains unchecked at3/21. Dedicated review should remain draft while this gate is unresolved.

Final verification: `npm run verify` exit0 on the final authentication-provider fix: lint, all workspace TypeScript, 40 shared/tool tests, **9 native tests**, Next production build, Android/iOS/web exports, Expo dependency check and doctor20/20 passed. `npm run db:verify` exit0 again (163 SQL assertions, all four migrations matched, advisors clear). Final rebuilt public artifact credential scan:173 files passed. Logs are ignored under `.tools/stage-0.3-final-verify.log` and `.tools/stage-0.3-db.log`; no credentials logged.

Final combined hosted browser run: **15/15 auth assertions passed** (11 Next production-server +4 Expo browser), with scoped fixture cleanup. This supersedes separate partial-run counts, while preserving their diagnostics above.

Final production-Next/Expo regression run after the sign-in fix: **21/22 passed** in52.3s; sole failure remains the unchanged founder-deferred mobile favorites reload assertion. No other regression failures remain in that run.


## Stage 0.3 initial completion — founder-approved generated links, 2026-12-01 (email evidence corrected below)

- Founder explicitly approved Supabase Admin generated links for synthetic accounts only. The exact requested `node scripts/auth-email.ts --generated-links-approved` passed **24 actual hosted assertions** on the final code across the existing Next and Expo verification/recovery screens. Checks require actual Auth error codes for unverified login, reused links and incorrect old passwords; network errors cannot satisfy rejection assertions. Both verification and recovery links reject reuse. Recovery completion signs out the recovery session; the new password successfully signs in. Hosted email confirmation was checked enabled before and after both flows.
- Each run creates only marked `stage03-email-…@rantelio.invalid` users on the pinned development project and deletes only its own captured IDs. The final successful run cleaned both synthetic accounts. Earlier diagnostic runs also cleaned their own fixtures. No generated link, password, token or privileged credential was printed or saved. No email was sent by this generated-link flow; actual email delivery/SMTP remains unverified.
- Prior PR CI run46543924547 failed in the new native auth regression before browser checks. This was an authentication-specific queued-event race, not the deferred Favorites defect. Added deterministic failing regressions, then fixed cancellation/generation guards for validations queued before logout and clear prior recovery proof on normal sign-in. Pending callbacks are cancelled on unmount. Native tests pass11/11; shared/tool tests41/41, including native recovery callback origin/type rejection coverage. The fixes and approved-flow evidence are in commit698fa45.
- Focused final checks passed: root lint, all workspace TypeScript, shared/native tests, rebuilt Android/iOS/web exports and credential scan173 public artifacts. Existing production Next build and hosted SQL163/SDK28/UI15 results remain applicable; no web implementation, SQL/migration, dependency, brand/design or scheduling changes were introduced in this completion. A stale Metro cache initially interrupted the Expo callback test; a normal development-bundler restart with `--clear` resolved it without GUI changes. Ignored `.tools/stage-0.3-email-acceptance.log` contains assertion labels/counts only.
- Physical Android/iOS Keychain, restart, OS deep-link handoff and native screen-reader checks are explicitly **UNVERIFIED**, preserved for the required device validation gate before pilot/release as the founder directed. Browser/mock results are not physical-device evidence. Founder-deferred Favorites test `tests/e2e/mobile.spec.ts:47` remains enabled and unchanged; the prior full browser result was21/22.
- Gate: **COMPLETE** for the approved Stage0.3 development acceptance; ROADMAP is4/21. Stage0.4 remains unauthorized/NOT_STARTED. No merge, deployment, production mutation, paid SMTP or new migration occurred. Supabase skill guidance was reused for Auth verification/recovery; existing Postgres/Expo Router guidance was not reloaded.

Final GitHub evidence for implementation commit `698fa453553219940f99a1c93bb8fdb933467165`: [Actions run46590053094](https://github.com/pavlospetrides/AppointoSaaS/actions/runs/46590053094) **SUCCESS**. Clean `npm ci`, full `npm run verify` and the complete browser suite passed in CI. The intermittent Favorites check passed in this run; its founder deferral and unchanged test remain preserved. PR#3 is prepared for ready-for-review status; no merge is authorized. Completion documentation is a separate follow-up commit with no implementation changes.


## PR #3 final review — platform-correct recovery evidence, 2026-12-01

- Review confirmed `scripts/auth-email.ts` hardcoded recovery callbacks to port3000 in both iterations. The earlier24-assertion result did **not** establish Expo recovery and is superseded here; its platform labels were insufficient. The callback now uses the loop’s platform origin. Signup, password-update, logout and recovered-password login transitions all require that same origin.
- Exact approved command `node scripts/auth-email.ts --generated-links-approved`: **28/28 assertions passed**, exit0. The Expo iteration reached its own port8081 callback and password-update screen, updated its password, signed out and denied protected account access, then signed in through the Expo form with the new password. Request-method/path counters additionally confirmed direct browser-to-Supabase password update, logout and password login, with **zero Next authentication-handler requests** during the Expo flow. Counters do not store bodies or credentials. Next recovery and recovered-password form login also passed on port3000.
- Verification/recovery links rejected reuse; the old password was rejected with the expected Auth error code; confirmation was enabled before and after the suite. Both invocation-owned synthetic accounts were deleted. No generated links, passwords, tokens or privileged credentials were emitted or persisted. No actual email delivery was verified or SMTP configured.
- Script ESLint and tools TypeScript passed (exit0). Initial diagnostic runs were interrupted before Expo recovery by the existing stale Metro module cache/server startup; their own accounts were cleaned. A normal preview restart with `--clear` and HTTP200 readiness allowed the final successful run. No mobile authentication implementation change was needed. No SQL, dependency, GUI, branding or Favorites test/code changes occurred.
- Only the acceptance harness and verification documentation changed. Stage0.3 remains COMPLETE and ROADMAP remains4/21; prior full-build/database/CI evidence is retained without rerunning unrelated implementation. Physical-device checks remain UNVERIFIED for their required gate. The founder-deferred Favorites issue remains preserved. PR#3 must not be merged automatically; Stage0.4 remains unauthorized.
