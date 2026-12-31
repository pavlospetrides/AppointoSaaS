# Production readiness audit — 2026-12-29

## Database release preparation — 2026-12-30

Publication authorized2026-12-31: reviewed database preparation, eight-index ordinary/concurrent proposals and rollback, offline68-file SQL verifier, read-only inventory/evidence, runbooks and [owner-action checklist](runbooks/DATABASE_OWNER_CHECKLIST.md). CI now checks the SQL manifest offline without database credentials. Base remains `c57b8689155a95ae6d79a84c6b063c13b71b5710`; final publication SHA and full CI status are resolved from draft PR24 history/checks and reported in the handoff. No new hosted inspection/mutation or SQL execution is implied by this publication;2026-12-30 evidence retains its capture time. Database runtime rehearsal, installation, history repair and real restore remain unperformed/NO-GO. Publication uses verification-before-completion and finishing-a-development-branch skills under the owner's explicit commit/push choice.

Started from draft PR24 `c57b8689155a95ae6d79a84c6b063c13b71b5710`. [Database release runbook](runbooks/DATABASE_RELEASE.md) now provides isolated rehearsal/rollback and native encrypted backup/restore templates, exact SQL order/checksums, permissions/costs and explicit execution gates. Fresh read-only reconciliation passes unchanged schema/ACL/RLS/constraints/policies/bucket state;55 recorded/56 local migrations, already-installed extended hours remains unrecorded. No source SQL or ledger mutation, backup/restore, infrastructure purchase, merge or deployment occurred.

New confirmed P2: `management_intents_pending_actor` is partial (`WHERE NOT acknowledged`), so full actor-FK coverage is missing. Revised **unapplied** FK proposal adds an eighth full index; bounded rollback removes only proposal indexes. Current [manifest](evidence/production-readiness/remediation-sql-manifest.json) and installation table below supersede the seven-index hashes/counts in historical evidence. [Fresh inventory](evidence/production-readiness/database-release-preparation.json); reusable `supabase/release/inspect.sql` executes only a read-only transaction. `scripts/verify-sql-release.ts` verifies65 canonical migration/proposal plus3 release SQL files offline and rejects altered, missing, duplicate and unsafe-path inputs. Ordinary/concurrent index variants have matching bounded rollback files and separate checksums. Final checks pass: **570/570 shared tests**, nine targeted tests, tools typecheck, focused lint,68-file integrity and whitespace review. No application behavior changed; native/browser/build suites were not rerun for this database-preparation-only change. Runtime SQL rehearsal and real encrypted backup/restore remain **unperformed/NO-GO**; new hosted targets, authorized SQL, runner/tools/key access and target-aware acceptance/Storage harness are still required. Skill: Supabase. Stage18/21/1.8 unchanged.

**Decision: NO-GO for production.** GitHub synchronization to draft PR24 is now authorized; SQL application, merge, deployment, force-push, branch deletion and purchases remain prohibited. Calendar, Receipt Printer, photos, booking, authentication, settings and verification safeguards are preserved. Roadmap18/21/Stage1.8 remain unchanged. Current synchronization results below supersede historical unpushed-worktree statements. GitHub synchronization is complete for the implementation; final receipt CI is checked separately before handoff.

## Final remediation and GitHub synchronization

Previous published PR24 SHA: `b8e0ed7ad0e6b2ab0298a2f58a0fd9a75302befa`. Current GitHub main inspected/fetched at `00b6a042471dca69ab4d0e1311d6631ddbe44c4e` is already an ancestor; no merge/rebase/conflict resolution or force-push is required. PR19 remains at `83b46af4c8b6cee1d2781ba11d6b1308a49205d7`, open/unmerged. Its valid environment/distribution/monitoring/rollback safeguards, exact-scheme callback guard, disabled Git deployments and health regression were reconciled into PR24. Historical stage/shared-preview/SQL-installer preparation remains on PR19, not deleted or installed. [Per-file reconciliation](evidence/production-readiness/repository-reconciliation.json).

Final implementation commit: `b0e3fcdabe402e357856822b689e607eec7b71e8`. Both GitHub push and PR CI runs completed successfully on that exact SHA. [Push CI](https://github.com/pavlospetrides/AppointoSaaS/actions/runs/52587477904) / [PR CI](https://github.com/pavlospetrides/AppointoSaaS/actions/runs/52587484056). [Machine-readable synchronization receipt](evidence/production-readiness/github-sync.json). A receipt commit cannot contain its own hash: the final implementation SHA is recorded literally, while the synchronization receipt's final HEAD is resolved from Git history and reported in the handoff. No application code is hidden in that distinction.

Uploaded scope: every reviewed local application/shared-contract/test/SQL-proposal change for photos and recovery, approved professional avatars, success notifications, dedicated business editors, Calendar, receipt lifecycle/fallback, customer/manual booking destinations, Auth/mode/preferences, initial verification and immediate verified-business edits, production configuration/archives/hosting templates, dependency compatibility, backup/schema tooling and runbooks. No redesign or unrelated feature was added. Local agent installations, secrets, generated screenshots, runtime traces, build caches and binary artifacts are excluded.23 changed generated screenshots were preserved under ignored local tooling before restoring their historical tracked versions. [All278 uploaded implementation/report files](evidence/production-readiness/sync-file-manifest.json) are recorded explicitly. The final receipt changes documentation/evidence only; the final handoff additionally verifies both CI runs for that receipt HEAD.

| Blocker | Current result | Remaining gate |
|---|---|---|
|20 moderate advisories|**0 critical/high/moderate/low** registry advisories after bounded modern glob15.0.19/minimatch11.0.30 upgrades. Legacy callable glob7/minimatch3 remain unchanged. Actual Jest/Expo/legacy consumers have compatibility regressions; no `--force`, suppression or SDK downgrade. [Evidence](evidence/production-readiness/sync-dependencies.json).|Native signed-binary acceptance and routine future maintenance.|
|Committed REST concurrency|**20 real hosted checks passed**: customer/customer and manual/customer one-winner races, committed readback, replay/parallel retry identity, manual source, buffers/adjacency, rescheduling, exact VERSION_CONFLICT, forbidden manual access and fresh authenticated REST read. [Evidence](evidence/production-readiness/committed-rest-booking.json).|Production-capacity/soak and post-install staging acceptance; no blanket closure of the separate physical P0 investigation.|
|REST fixture finalization|Synthetic appointments cancelled through supported RPCs; businesses deactivated and test users signed out/disabled. Append-only history deliberately retained; no trigger disabled or history deleted. Local ownership journal supports guarded `--cleanup`, contains no credentials and is excluded.|No hidden active test appointments; retain immutable synthetic evidence rather than weakening deletion guards.|
|Schema/history|Read-only reconciliation still matches185 functions/ACLs,54 RLS/grant sets,323 constraints,21 policies and bucket configuration;55 recorded/56 local migrations. Extended hours is already installed but unrecorded.|Ledger repair is SQL/metadata mutation and remains unauthorized. Never replay that migration or previously installed proposals.|
|Prepared recovery SQL|Four inspected-function hashes, owner/session/tenant guards, service-only RPCs and permanent UUID fences remain intact; structural/protocol tests retained.|**Runtime SQL rehearsal not executed.** Even rollback-only DDL applies SQL and conflicts with the explicit prohibition. An approved isolated target plus authorization are required; do not describe static checks as a rehearsal.|
|Backup/restore|Offline integrity/isolation regressions and actual private Storage read/inventory checks performed without exporting image bytes. [Inventory](evidence/production-readiness/sync-storage-inventory.json). Native export/encryption tools and approved encrypted backup/restore target are unavailable here.|No real backup or restore is claimed. Restore applies SQL and remains prohibited; secure runner/key access, isolated target and approved RPO/RTO still required.|
|Release safeguards|Scoped independent environment preflight, exact scheme/origin matching including wildcard/invalid DNS rejection, mandatory recovery capability, archive exclusions and pinned CI action SHAs. Vercel Git auto-deployment is disabled at repo/app roots; no deploy workflow is introduced.|Actual independent projects/permanent HTTPS host/TLS, signing/app version/identities and real release-device acceptance. No resource activation or purchase.|

Expected domain conflicts remain typed errors: the installed RPC maps PostgreSQL40001 VERSION_CONFLICT to HTTP500; the acceptance explicitly asserts that safe code, not any arbitrary error. It is not counted as an unexplained server failure. No SQL or error validation was relaxed to change the result.

### Final local verification

- Isolated clean `npm ci`:1450 installed/1466 audited, zero registry advisories. Full `npm run verify` exits0: lint/types, shared566/native319, Next build, all Expo platform exports, compatibility and Doctor20/20.
- Final publication follow-up: **568/568 shared tests**,46 affected native Auth/onboarding tests, tools types; all pass. Greek encoding repairs are covered by a shipped-source integrity check. Full native result remains319; GitHub CI reran the complete committed final source successfully. The final documentation-only receipt HEAD also requires successful CI before handoff.
- Complete browser suite: **134/134**. Frozen Deno checks both pass. Actual authenticated media acceptance: HTTPS14/14 and professional11/11; real hosted two-owner loopback25/25. Committed REST booking20/20; these are not physical-device tests.
- Schema read-only reconciliation passes after canonical SQL normalization. Private Storage inventory/download checks confirm four linked objects and no orphan/cleanup entries, without exporting private image bytes.
- Initial fixture/cold-load failures are retained and excluded as passes. The callback guard stayed strict; JSDOM loading moved to module initialization without increasing deadlines or removing assertions. No failed test was disabled.
- Development leases expire and stopped endpoints are invalidated; runtime endpoints/QR/logs are local-only. No current device or production connectivity is inferred from historical liveness.

[Current verification receipt](evidence/production-readiness/sync-verification.json), [dependency evidence](evidence/production-readiness/sync-dependencies.json), [publication scan](evidence/production-readiness/sync-publication-scan.json). Skills used for this synchronization: verification-before-completion for fresh evidence and finishing-a-development-branch for the already authorized draft-PR push; no merge/branch cleanup was selected.

### SQL installation order and exact checksums (not authorized to execute)

Existing development: first run the read-only reconciler and inspect captured definitions; review the unrecorded extended-hours history before an explicitly authorized ledger-only repair. Do not execute its migration again. All existing media/description/published-edit/event-trigger/post-approval proposals observed installed must be skipped, not replayed.

For a newly approved empty isolated target: the56 migration files in lexical order, then professional-photo, optional-description, published-business-updates, event-trigger restriction, post-approval edits, recovery fence, and FK indexes. The hash-guarded proposals must match the composed target definitions; stop and rebase against reviewed actual definitions on mismatch, never remove guards. No fresh-target replay or rollback compilation is asserted. Secret-backed cron/providers require separate environment setup and authorization.

| Proposal order after migrations | SHA256 | Existing development |
|---|---|---|
|1. `20261222120000_professional_profile_photos.sql`|`b5194cca86c17b92b737e8a801c2c7f0c50d80c0bf5a145cf54f5eaccb1d2671`|Already installed: do not replay|
|2. `onboarding-optional-description.sql`|`768be18addd6759055bd492b8cd83fda909a9db33a24fefb9daebff7285d978d`|Already installed: do not replay|
|3. `published-business-updates.sql`|`66890fb8d177803e57eabe3407d78c3871466875dfeee17714f85f394b286671`|Already installed: do not replay|
|4. `restrict-event-trigger-execution.sql`|`bf6f63860f12692199a2e865ce8621356d506c62ac2f254d9d6cfff9827a09e6`|Already installed: do not replay|
|5. `post-approval-business-edits.sql`|`3c0a97125bb4e1fc5c15b1de8c2adf85bb22185d16dda2f0b50041febe543a07`|Already installed: do not replay|
|6. `production-media-cleanup-fence.sql`|`b01f53be76052f605c995d5112ae470ac640216294cb36e32e4d7e044e4c949c`|Prepared only: authorization/rehearsal required|
|7. `production-fk-indexes.sql`|`dbc6a3f3cb0a942ac840242687183456ec93ef7a296a8ab81487f2fd5eebdc63`|Prepared only: revised eight-index proposal, authorization/rehearsal required|

[Full migration/proposal/rollback checksums](evidence/production-readiness/remediation-sql-manifest.json) remain the installation source of truth. Recovery rollback refuses downgrade once retired IDs exist; keep fences and roll forward then. Index rollback removes only newly named indexes. Verify all hashes, function ACLs/RLS, GiST exclusion, bucket privacy and authenticated journeys after any future approved installation.

SQL byte policy: `.gitattributes` enforces LF for all Supabase SQL. Publication review detected CRLF/LF checksum differences before pushing; current manifests/table use canonical Git/LF bytes. The [original Windows-byte manifest](evidence/production-readiness/sql-manifest-windows-original.json) is preserved as historical evidence, not an installation authority. No SQL content semantics or hosted definitions changed.

### Physical-device and infrastructure requirements

Actual signed iOS/Android builds must work without Metro/Expo Go/LAN/tunnels. Test HEIC/JPEG/PNG at every photo entry point; active/expired recovery after lost response, missing cache, cancellation and restart; replacement/deletion and public visibility; customer/manual booking mode/destinations, receipt fallback, calendar/DST, offline/refresh/account switching, exact-scheme recovery links and Greek/English/light/dark/accessibility. Record build/commit/device/OS and safe stage/status codes. This task has no device control or signing credentials and claims no new physical acceptance. Production monitoring/cleanup schedule, ingress/load, encrypted restore proof, admin-MFA/revocation, provider/legal/retention activation and owner approval remain gates.

## Scope and evidence boundaries

Inspected the tracked/untracked source inventory and working diff; CI/lockfiles/configuration; booking, management, session/mode/recovery, media, notification/privacy boundaries; PR24 and PR19; and live read-only Supabase catalog, function bodies/ACLs, constraints, policies, buckets, settings and cron. This is a risk-based audit, not a proof of every line or an independent penetration test. Existing development accounts/data were preserved. Synthetic acceptance owns and removes only its own fixtures.

- [PR24](https://github.com/pavlospetrides/AppointoSaaS/pull/24): open/draft, head`b8e0ed7ad0e6b2ab0298a2f58a0fd9a75302befa`; remote head CI successful. That CI does **not** cover this unpushed working tree.
- [PR19](https://github.com/pavlospetrides/AppointoSaaS/pull/19): open/unmerged, head`83b46af4c8b6cee1d2781ba11d6b1308a49205d7`, conflicting with main. Selected environment/distribution safeguards were reconciled locally rather than merging its branch or replacing PR24 workflows. Its historical shared-preview backend exception is superseded here by independent staging/production preparation.
- Evidence: [PR metadata](evidence/production-readiness/prs.json), [hosted catalog](evidence/production-readiness/hosted-catalog.json), [SQL hashes/baseline](evidence/production-readiness/sql-manifest.json), [current dependency findings](evidence/production-readiness/remediation-dependencies.json), [bounded hosted latency](evidence/production-readiness/hosted-readonly-performance.json). Raw credentials, connection strings, user identities and request bodies are excluded.

## Remediation continuation - 2026-12-29

Current decision remains **NO-GO**. Local code fixes and external release gates are separated below; earlier verification is historical evidence. No SQL, ledger repair, provider activation, purchase, push, merge or deployment occurred.

| Item | Confirmed correction / evidence | Remaining gate |
|---|---|---|
| Six high dependency advisories | Registry now **0 critical / 0 high / 20 moderate**. Scoped paired selector/parser upgrades; actual SVG adapter, JSDOM parse/serialize and strict transitive type tests. [Dependency evidence](evidence/production-readiness/remediation-dependencies.json). | Moderate tooling maintenance and signed native compatibility acceptance. |
| Expired media operations | Shared strict recovery contracts; service-only owner/session/tenant retirement; UUID tombstones fence every reservation/commit. Native and browser journals preserve uncertain identities until positive retirement plus fresh authoritative absence. Replacement identities are durable before transfer. Browser per-field locks, bounded conversion/transfer, cancellation and confirmed-only success; missing native cached files retain the original intent until replacement selection. | Revised SQL remains **unapplied**. Production/staging require recovery capability1 and fail503 when absent. SQL compile/race/rollback acceptance and signed-device interruption/restart checks remain mandatory. |
| Booking concurrency | **23 hosted checks passed** using actual Supabase-issued sessions and parallel authenticated SQL transactions: real lock contention, replay, overlap/buffers/adjacency, manual/customer paths and authorization. All appointments rolled back; invocation-owned business/Auth fixtures removed. [Evidence](evidence/production-readiness/booking-rollback-races.json). | This proves transactional lock behavior, not a committed REST winner/loser race or capacity. Existing GiST exclusion and shared engine retained. Separate P0 investigation remains open. |
| Schema reconciliation | Read-only `scripts/schema-reconcile.ts` checks185 function definitions/ACLs,54 table RLS/grants,323 constraints,21 policies, bucket limits/privacy, ledger and migration file hashes.55 recorded/56 local; only the previously installed extended-hours migration is unrecorded. [Result](evidence/production-readiness/schema-reconciliation.json). | Authorized ledger repair/fresh isolated staging rehearsal. Never replay that migration or manually installed proposals. |
| Environment/native isolation | Permanent API origins must be reviewed HTTPS DNS names; IP literals, unspecified/link-local IPv4/IPv6, LAN and tunnel hosts rejected outside development. Release profiles/templates require recovery; Next runtime uses pure preflight without Node-only Edge imports. | Actual independent projects/domains, approved app IDs/version/EAS project, signing credentials and native build runners. No cloud build or signed binary claimed. |
| Backup/restore | Streaming offline artifact integrity/completeness/path verification, guarded isolated restore planning and regression tests in `scripts/backup-readiness.ts`; [runbook](runbooks/BACKUP_RESTORE.md) covers Auth, Storage bytes, managed objects, key recovery, RPO/RTO and rollback. | No real encrypted backup or restore rehearsal performed. Requires approved isolated hosted target, secure runner/key access and retention decisions. CLI container-based dump is not run on this no-Docker workstation. |

Dependency choices: a direct `domutils4` override under old selector5 was rejected because removed APIs would break that adapter. Instead, only `react-native-svg`'s selector subtree is pinned to selector7 and its matching DOM packages; the Expo-pinned native SVG binding is unchanged. JSDOM26 and its types use patched parse5 8.1.1. Node24 CommonJS/ESM compatibility and actual consumers were tested. Jest30's VM needs a test-only esbuild CommonJS bridge of the **real upgraded selector source**, generated under ignored `.expo/jest`; production Metro bundles original ESM. No dependency source fork, advisory suppression, `npm audit fix --force`, blanket override or SDK downgrade was used. Reassess/remove scoped overrides when upstream consumers adopt compatible fixes.

The recovery fence is by business/media UUID, not just filename extension. Cleanup claims use the same business lock, refuse attached paths and re-enqueue late writes to retired identities. Tombstones must not be purged on an arbitrary TTL. A missing capability may resume the same legacy ID only in explicit development mode; it never authorizes client-side rotation from an empty read. Production templates/EAS profiles require the protocol. Already committed uncertain requests are reconciled without reattachment; failed/cancelled requests retain selection and journal. Existing approval, suspension, session/RLS/tenant/file-validation checks are unchanged.

SQL order for this revision: inspect the unchanged hosted baseline; obtain separate installation approval; first rehearse the revised `production-media-cleanup-fence.sql` against that baseline in isolated staging, including service-only recovery/claim/capability RPCs and four guarded reserve/commit functions; verify late-write/retirement/cleanup races; coordinate required client/server configuration and managed cleanup worker only after capability acceptance. The independent FK-index proposal follows its own lock/size review. [Revision checksums](evidence/production-readiness/remediation-sql-manifest.json) supersede earlier hashes for revised proposals; the original manifest remains historical evidence. Rollback refuses downgrade when retired IDs exist; roll forward then. No ledger repair SQL or DDL was executed to satisfy tests.

Continuation commands (PowerShell from repository root; pinned runtime and isolated clean install remain as below):

```powershell
node scripts/schema-reconcile.ts
node scripts/booking-race-rollback.ts
node scripts/backup-readiness.ts verify 'D:\approved-encrypted-backup'
node node_modules/typescript/bin/tsc -p tsconfig.dependency-compatibility.json
npm.cmd ls css-select domutils parse5 jsdom node-forge esbuild
npm.cmd audit --audit-level=high
```

The backup command requires actual operator-provided artifacts and is not reported as a successful backup test. Hosted rollback races create/remove only invocation-owned synthetic fixtures; no triggers are disabled. Updated verification results are recorded in [remediation-verification.json](evidence/production-readiness/remediation-verification.json).

| Continuation verification | Actual result |
|---|---|
| Isolated clean install / full CI-equivalent pipeline |1512 packages, `npm ci` exit0; `npm run verify` exit0: lint/types, shared560/native317, Next and all Expo exports, compatibility, Doctor20/20. |
| Final source follow-up |Shared **563/563**, native **318/318** in50 suites; full lint/types and final API/tools lint/types pass; strict parser declarations pass with `skipLibCheck:false`. |
| Full browser rerun |**133/133**,6.9minutes, pinned Node24.22.3/npm11.19.1. Mocked/component/fixture evidence, not hosted or device acceptance. |
| Edge Functions |Both Deno2.9.6 frozen checks pass; no provider execution. |
| Actual authenticated media |Latest rebuilt HTTPS logo/cover **14/14**; HTTPS professional replacement/deletion **11/11**; explicit loopback two-owner real hosted API/Storage **25/25**. All owned fixtures cleaned; no device claim. |
| Hosted booking |**23** real authenticated SQL-transaction checks; actual lock waits and all appointment mutations rolled back. No DDL or committed REST-race claim. |
| Credential bytes / runtime |1207 source files,249 public artifacts and current served iOS bundle:0 configured private-value matches. HTTPS probe200, direct Next readiness200/ownerContract2, iOS200 with current reachable origin and recovery code. Evidence (local artifact excluded from GitHub). |
| Production preflight |Web/mobile preflight and production Expo config each intentionally exit1: `ENVIRONMENT_NOT_PROVISIONED`. No release binary, deployment or staging credentials fabricated. |
| Preservation |55 migration records; approved logo1/cover1/professional2;4 Storage objects;0 unattached/cleanup entries;0 active overlapping appointment pairs. Recovery SQL absent. [Final aggregates](evidence/production-readiness/remediation-hosted-final-state.json). |

Initial wrong-runtime browser startup and the incorrect public-GET exposure probe are retained in ignored logs and excluded from passing evidence. No product restriction was removed to correct either harness. Dev Expo/API remain running at `exp://<LAN_IP>:8183`; QR (local artifact excluded from GitHub). Its temporary HTTPS lease is development-only and expires; current verified origin is in the runtime evidence. No physical iPhone or signed Android/iOS acceptance was performed in this continuation.


## Findings and remediation

Severity describes release impact, not a claim that development is compromised.

| Severity / finding | Confirmed source or evidence | Local action / remaining gate |
|---|---|---|
| P0: development configuration was the only supported backend; production could select development credentials | `packages/api-client/src/auth.ts`; `apps/web/src/business/media-server.ts`; `apps/web/src/privacy/server.ts`; missing PR19 configuration | Reconciled `deployment.ts`, `verify-environment.ts`, scoped server-key selection, auth/CSP/Edge configuration and build/runtime checks. Staging/production targets remain deliberately null until actual independent resources/identities are approved. Unknown targets, collisions, development secrets and temporary HTTPS origins fail closed. |
| P0: default hosting transport cannot carry the existing media contract | 5 MiB file limit plus multipart overhead; [Vercel defaults and opt-in limits](https://vercel.com/docs/functions/limitations), [large-body requirements](https://vercel.com/changelog/vercel-functions-now-support-request-bodies-up-to-20mib) | No file validation reduction or timeout workaround. Prepared same-Next standalone Linux image and6MiB TLS ingress. Default Vercel deployments blocked; its paid-plan20MiB opt-in is not enabled. Host selection, commercial eligibility, ingress and actual maximum upload/download validation remain approval/deployment gates. |
| P1: full CI did not pass for pending local code | Workspace lint found invalid CommonJS directives, animation refs read during render, booking actor-ref assignment during render and effect-driven saved-state | Corrected config globals/import order; stable lazy animation state; effect-owned gesture responder; reactive pending-photo presentation; commit-phase actor synchronization; server-provided saved flag. No lint/security rule disabled and no printer redesign. |
| P1: native tests could silently report success without running | `jest-expo` preset sets`passWithNoTests=true`; isolated Windows `<rootDir>` glob discovered0 tests | Explicit fail-on-zero and root-scoped portable test glob in`apps/mobile/jest.config.cjs`. Discovery now50 suites. Initial zero-test result rejected as evidence. |
| P1: vulnerable transitive dependencies | Registry audit initially0 critical/7 high/22 moderate | Compatible lockfile update`node-forge1.4.5→1.6.0`; latest0 critical/0 high/20 moderate after scoped, consumer-tested selector/parser upgrades described above. No forced downgrade or advisory suppression. Remaining moderate maintenance and signed-binary acceptance stay visible. |
| P1: hosted schema and migration ledger differ |55 recorded migrations;56 local migration files. `20261215072705_owner_extended_professional_hours.sql` objects/capability already exist; professional-media and later proposals also installed manually | Captured actual function hashes/ACLs and installed capabilities. Do not replay old files. Existing development requires baseline/ledger reconciliation approval, not automatic`db push`. Historical “uninstalled” notes are superseded by this inspection. |
| P1: expired pending media cannot resume its original reservation | Installed reservation inserts a one-hour queue entry; duplicate ID does not renew it; commit requires an unexpired entry | Existing bounded UI/journal avoids duplicate success and preserves selection, but the expired-ID recovery protocol is now implemented locally and requires the revised service-only SQL fence/capability. That SQL remains unapplied; live protocol race acceptance remains required before release. Never clear an uncertain journal merely because a read is empty. |
| P1: media cleanup is a workstation-only command, with no production schedule/fencing | `scripts/business-media-cleanup.ts` loads pinned development credentials; cron contains notifications only | Prepared `scripts/media-cleanup-job.ts` and`production-media-cleanup-fence.sql`. Job claims permanently fenced expired paths before deletion, is bounded and fails closed on missing schema/configuration. It is not activated. Install/test the fence and configure a managed schedule/alerts before production. Old list-only cleanup is not the production worker. |
| P1: production native identity/signing not provisioned | Current PR24 had no EAS profiles; version0.0.0, dev scheme and no approved app IDs | Reconciled guarded`app.config.ts`, standalone APK/Simulator/preview/store profiles, explicit environments, remote build-number incrementing and archive exclusions. App IDs/project UUIDs remain null. Native compilation, signing and installed-device checks remain external gates. JS export is not a native binary. |
| P1: environment-specific Edge services missing | AI and notification handlers pinned the development URL | Reconciled PR19 target guards into both handlers. Unapproved environments return unavailable; no fallback to development. Existing deployed functions were not replaced and providers remain disabled. |
| P1: production operational/privacy gates absent | No isolated restore, production scheduler, alert destination or approved external delivery configuration | Prepared deployment/monitor/rollback instructions below. Email/push/AI/destructive retention remain unavailable and must not be described as enabled. Legal/retention policy, processor accounts and restore proof remain gates. |
| P2: browser/server request resilience | Server auth/native-bearer/privacy SDK fetches lacked explicit transport bounds; direct Next body reads depended on the development proxy deadline | Added20-second server fetch bounds preserving caller abort signals and an independent30-second body deadline for upload/deletion. Stalls cancel the reader and report408/TIMEOUT, not forbidden authentication. Existing photo processing/HTTP/task cancellation, stable IDs and authoritative reads retained. End-to-end slow/offline testing on signed binaries remains required. |
| P2: development fixtures exposed through explicit preview routes | `apps/web/proxy.ts`; native`preview-context.tsx` | Non-development environments reject explicit synthetic/admin-demo routes; native catalogue stays live. Fixture packages/tests remain legitimate development tooling, not fallback inventory. |
| P2: eight uncovered foreign keys | Profile-change actor, onboarding business, privacy-audit actor, deletion executor, retention subject, staff authorization actor/business-staff, plus management-intent actor (confirmed2026-12-30; existing pending-only index is insufficient) | Revised unapplied eight-index proposal, bounded rollback and separate concurrent alternatives; exact hashes in the database release runbook. No SQL applied. Target lock/size review and isolated rehearsal remain required. |
| P2: dependency/supply-chain maintenance | Deprecated transitive tooling and version-tagged CI actions | Findings retained. Do not turn dependency warnings into a green security release gate; review/pin immutable action SHAs and compatible supported tooling before release. |

## Permanent architecture

One modular Next.js application serves web and the existing authenticated media API at an approved permanent HTTPS origin. Native signed binaries embed that environment's approved origin and public Supabase configuration. Supabase remains Postgres/Auth/private Storage; booking mutations stay in the shared transactional RPC engine. No second booking server or public Storage bucket is introduced.

`deploy/Dockerfile` prepares Next standalone output on Linux; `deploy/nginx-media.conf.example` prepares TLS,6MiB ingress, bounded body reads and rate limits. These are unexecuted deployment templates. This Windows audit does not use Docker/WSL/local Supabase. An owner-approved commercially eligible managed host must provide TLS certificates, private runtime secret injection, health checks, restart policy and immutable artifact rollback. No host/account has been purchased or provisioned. [Vercel Hobby is non-commercial](https://vercel.com/pricing); no existing plan was upgraded.

Public/secret-placeholder templates are in`docs/deployment/{staging,production}-{web,mobile}.env.example`. `release-checks.yml.example` prepares a manual main-branch validation gate with no secrets/deployment; its high-severity dependency gate now passes; unprovisioned environment preflight still blocks release. It is outside active workflows. Configure real runtime secrets privately and review action SHAs before activation.

| Environment | Backend / origin | Release behavior |
|---|---|---|
| Development | Existing pinned`pdraombytacqqseueuvf`; local Expo/Next and temporary media tunnel permitted | `scripts/start-iphone.ps1` only. Discovery is native`__DEV__`-gated and exact-host/short-lease validated. Not a production dependency. |
| Staging | Separate Supabase project and permanent HTTPS origin, presently unprovisioned | Review public identities in`deploymentTargets`; scoped`SUPABASE_STAGING_SECRET_KEY`; preview EAS environment. Never inherit development credentials or fixtures. |
| Production | Separate Supabase project and permanent HTTPS origin, presently unprovisioned | Scoped`SUPABASE_PRODUCTION_SECRET_KEY`, approved app IDs/EAS UUID, store profile and production environment. No Metro, Expo Go, LAN, localhost, development discovery or tunnel. |

No provider, CDN caching, wildcard Origin or browser CSRF bypass was added. Native bearer requests still require verified Auth user, actor, live session and business owner. Browser writes retain exact-origin checks. Request Host/forwarded headers are not authorization. Private media uses an uncached application proxy with eligibility checked again after Storage I/O, so there is no long-lived signed public URL to expire or outlive suspension. Replacement changes media identity; deletion removes the public projection and image reads fail closed.

The standalone build requires reviewed public settings and a BuildKit secret mount for scoped build-time settings; no secret build arguments or credential files in the build context. Runtime must receive the matching environment. Approve public identities/configuration first; current null targets intentionally block deployment. Pin the validated Linux base image digest in the actual release manifest. Validate ingress requests and streamed responses up to the application limit on the selected host, including browser CSRF and native bearer requests, before release.

## Data integrity and security inspection

- Installed customer/manual create, cancel, reschedule and status RPCs converge on`private.mutate_booking`. Inspected live definition checks verified actor/live session, expected actor, business-first locks, role/tenant authorization, recovery fence, stable actor/operation/idempotency key and payload hash, version/policy snapshots, current service/staff eligibility and authoritative response. History/outbox are transactional. Neither receipt animation nor success toast creates a booking.
- `appointments_no_overlap` is a live GiST exclusion on staff and`[occupied_from,occupied_until)` for confirmed/completed appointments. Buffers participate in occupancy; cancelled/no-show states follow the existing policy. UTC identities and Europe/Nicosia wall time remain separate. Existing local regression coverage includes DST gaps/folds, adjacency, overlap, cancellation/reschedule, lost-response recovery and both booking confirmation destinations.
- Fresh hosted rollback race checks now pass23/23 via `booking-race-rollback.ts`, with actual Auth sessions and lock waits and no DDL. The older `booking-cloud.ts` remains unrun because its cleanup disables append-only triggers. A committed REST race still requires an authorized isolated environment; keep the prior P0 investigation open.
- Every inspected public/private table has RLS; none grants direct authenticated writes. All inspected SECURITY DEFINER functions have explicit search paths. Anonymous EXECUTE warnings correspond to public catalogue/availability/media projection RPCs; those still require published/eligible/approved records. Do not revoke intended catalogue reads or grant table-wide access to silence advisors. Private no-policy tables intentionally deny direct access.
- `private.admin_assured` checks actual platform-admin membership, AAL2 JWT, current Auth session/factor ownership, verified factor and session expiry. Existing event-trigger direct execution is revoked from PUBLIC/anon/authenticated; automatic RLS is preserved. Fresh hosted admin-MFA/revocation execution remains a gate.
- Fresh hosted type generation agrees with all24 public table field sets and72 RPC argument sets; formatting/helper metadata differ, so no unrelated generated-file rewrite was made. This comparison does not certify every JSON return shape; runtime DTO validation remains required. [Comparison](evidence/production-readiness/type-reconciliation.json).
- Storage bucket`business-media` is private,5MiB, JPEG/PNG/WebP only. Server decodes pixels, rejects animation/SVG/truncation, caps pixels, re-encodes and strips metadata. iPhone HEIC is converted to actual JPEG before transfer; no server HEIC support is fabricated. Four real existing attachments: logo1/cover1/professional2, all approved; four objects; zero unattached/cleanup entries at inspection.
- Initial admin verification remains mandatory. Current hosted post-approval capability allows ordinary verified-business edits/photos immediately while retaining published/verified status. Suspension/reporting/authorization/RLS remain authoritative. No approval policy was changed by this audit.
- Safe logs contain stage/status/error code/correlation metadata, not tokens, image URIs, credentials or payloads. Server request-error monitoring constructs an allowlisted event and omits the raw error/request. Provider/ingress logs require the same retention/access controls.

## SQL reconciliation and installation order

**Existing development: install nothing automatically.** [The manifest](evidence/production-readiness/sql-manifest.json) contains SHA256 for every local migration/proposal and MD5 catalog hashes identify installed functions. File hashes identify bytes; they do not prove an installed migration was recorded or semantically identical. Missing ledger history is not permission to replay DDL.

Already observed: extended professional hours; professional media; optional-description readiness; published-business editing; revoked event-trigger execution; post-approval immediate editing/media capability. Preserve those definitions and the current verification policy. An authorized ledger repair must first reconcile every affected object against this captured baseline and historical installation, then mark the existing version applied without rerunning its SQL. No fabricated migration entry or repair was performed.

For a **new empty approved isolated staging project**, reviewed installation order is: the56 migration files in lexical order (no synthetic seed), professional-photo proposal, optional-description proposal, published-business-updates proposal, event-trigger restriction, then post-approval-business-edits. The latter is pinned to historical function hashes: stop on any mismatch and rebase against the composed staging definitions; never delete/bypass the preflight. Existing proposals are not asserted fresh-project replay-ready until that isolated rehearsal passes. Secret-backed cron/provider settings are separate per-environment setup, never copied from development.

New audit proposals, only after separate authorization and baseline verification:

1. `supabase/proposals/production-media-cleanup-fence.sql`:4 exact function-hash guards, private RLS tombstones, service-only cleanup claim and preserved reservation/commit authorization/approval rules. Compile/transaction/race-test in staging first; then coordinate worker/client recovery adoption. Do not activate a list-only production cleanup job. Rollback file refuses downgrade after any retired path exists; retain fencing and roll forward in that case.
2. `supabase/proposals/production-fk-indexes.sql`:7 additive indexes, independent of photo policy. Its rollback drops only the newly named audit indexes. Check existing indexes, table sizes and lock budget before approval; production-scale tables need a separately reviewed concurrent-index script.

Both are **offline structural checks only**, not PostgreSQL runtime acceptance. No DDL was executed for compilation or rollback testing. Recompute file SHA256 and compare the manifest immediately before any authorized installation. Re-inspect function hashes/ACLs/RLS/exclusion/bucket/privacy flags and rerun authenticated tenant/security/media/booking acceptance afterward. Never use rollback to remove verified-business policy or overlap protection.

## Operations, monitoring and rollback

- Liveness/config: uncached`GET /api/health`, explicitly`database:not_checked`. Alert on503/process exit and restart-loop rate; it is not an authenticated upload proof. Separately monitor a protected synthetic staging journey and DB health.
- Collect allowlisted request failures and media stage/status counts; alert on403 spikes,5xx, upload/commit latency and incomplete readback. Do not log Authorization, cookies, multipart bodies, private filenames, booking contacts or raw provider errors. Configure log retention/access and actual alert owner before release.
- Cleanup: prepared job defaults disabled, requires non-development approved target, scoped server secret and installed claim RPC; max20 objects/run and20-second transport bounds. Suggested schedule every5 minutes, single worker with platform lease; alert on failure/age/backlog. It was not activated or run against current media. Existing development notification cron remains unchanged.
- Notifications: live in-app worker/scheduler enabled; email/push disabled. No Resend sender/domain, APNs/FCM delivery configuration, receipt monitoring or real-provider acceptance is claimed. AI disabled with database budget0; offline quality and activation gates remain. Destructive retention remains disabled; approved legal periods, export/delete execution and processor deletion evidence remain mandatory.
- Release: build immutable artifact from reviewed source+lock+public target config; security/dependency and CI gates first. Deploy only with approval to staging; verify maximum media transport, authenticated tenant/security/races and restart behavior. Production promotion is a separate approval.
- Rollback: keep prior signed app and API image/config digest, backward-compatible contracts and scoped secret versions. Stop unsafe writes/jobs first. Roll back application artifact/traffic only after compatible-schema review; do not automatically run down migrations, undo publication or remove exclusion/RLS. Restore requires a new isolated target and validation before traffic switches. Backup existence is not restore evidence. EAS updates are disabled; no OTA can silently substitute for signed release acceptance.

## Mobile release and external dependencies

`apps/mobile/eas.json` prepares development/internal APK, unsigned iOS Simulator, preview/TestFlight and production AAB/IPA profiles. Store builds are standalone, not development clients. Each profile selects its explicit environment; production uses remote incrementing build numbers. No automatic submit/production deployment exists. `.easignore` at repository/app levels and `.dockerignore` exclude local env, keys, credentials, tooling and generated artifacts. Signing secrets must stay in approved managed credentials/secret storage, never public Expo variables.

Still needed: approved production/staging app identifiers and version, actual EAS project UUID/account/build entitlement, Android SDK/JDK/ADB or approved build runner, Mac/Xcode or approved iOS cloud runner, Android signing/upload key, Apple team/provisioning/capabilities and Apple Developer membership for store/TestFlight distribution; Play Console registration/service account only for a chosen Play track. APNs/FCM/provider credentials are separate if push is enabled. No account, membership, signing key or paid build has been created. Windows cannot produce or validate an iOS-signed binary here. Export/Doctor checks do not prove signing, startup, native permissions, HEIC or device networking.

## Original audit verification ledger (historical; continuation results above supersede counts)

Fresh clean install uses an isolated ignored source copy, with local credential files excluded, pinned Node24.22.3/npm11.19.1 and the updated lockfile. It preserves the active workspace. Initial lint/zero-test/stale-review failures are retained in ignored logs and were not counted as success. Final counts and limitations are recorded in [verification.json](evidence/production-readiness/verification.json).

| Check | Actual result |
|---|---|
| Clean install / complete verification | `npm ci`:1511 packages; full lint/types/shared543/native315/build/export/compatibility/Doctor20/20 passed. Final body-deadline follow-up: all545 shared tests plus full final lint/typecheck pass. |
| Browser | Initial130/133; corrected two obsolete photo-route mocks and the fixture shell's omitted saved prop. Full rerun133/133 in7.6minutes. Decoded-image/no-booking/persistence assertions retained. |
| Edge Functions | Both pinned Deno2.9.6 frozen checks passed, no provider calls. |
| Latest rebuilt HTTPS API / real hosted Storage |14/14; [final result](evidence/production-readiness/authenticated-final-https.json). New5MiB transport startup probe5293ms. |
| Real hosted full media / professional acceptance through explicit loopback |25/25 and11/11; [full two-owner result](evidence/production-readiness/authenticated-full-media-local.json), [professional public replacement/deletion](evidence/production-readiness/authenticated-professionals-local.json). These are not HTTPS/device evidence. |
| Direct stalled Next request, bypassing proxy |408 / multipart / TIMEOUT after30015ms; [actual network result](evidence/production-readiness/direct-body-timeout.json). No authenticated mutation attempted. |
| Credential byte scan |1180 source/artifact-input files and249 public artifacts,0 configured private values matched. Not image OCR or a complete secret-discovery proof. |
| Live preservation |55 migration records unchanged; approved cover1/logo1/professional2; Storage4; unattached0; cleanup0; prepared fence absent. [Final read-only state](evidence/production-readiness/hosted-final-state.json). |

An intermediate HTTPS professional test failed while the temporary tunnel was unhealthy; it is not counted as passed or erased by loopback success. Source inspection also corrected that test's obsolete expectation of a second review. Latest rebuilt HTTPS smoke passes; complete production ingress/egress and signed-device testing remain open. No unapproved DDL was used to make tests pass.

Development services remain running after latest-source rebuild/cache clearing. Expo`exp://<LAN_IP>:8183`, QR (local artifact excluded from GitHub); current HTTPS/bundle verification (local artifact excluded from GitHub). This free temporary session expires and is not the permanent architecture.

- Shared/native/browser tests are mocked/component/fixture evidence unless explicitly identified as hosted.
- [Authenticated media smoke](evidence/production-readiness/authenticated-media.json): real HTTPS/API/RPC/private Storage JPEG/PNG, concurrent stable identities, replay, deletion, CSRF/forged-session rejection and protected-data/schema preservation. Not a physical-device test.
- Hosted professional replacement/deletion and full two-owner media results are recorded separately when completed. Synthetic publication setup is invocation-owned; it does not demonstrate a real admin's MFA workflow. Current verified-business replacement is expected immediately visible, not pending another review.
- [Hosted performance](evidence/production-readiness/hosted-readonly-performance.json):24 public marketplace reads, concurrency3,0 errors, median527ms/p952056ms, current tiny development dataset/network. Read RPCs may update abuse counters. No production throughput, large-dataset, soak or write-contention claim.
- Physical evidence: user reports working development core flows and earlier logo acceptance; a live approved cover attachment now also persists. This audit did not control an iPhone/Android or run signed binaries. Full release-device/restart/offline/account-switch/HEIC/accessibility/receipt acceptance remains open.

Required final gates: remaining moderate dependency maintenance and signed-native compatibility; independently provisioned environments/permanent host; reconciled/rehearsed schema and approved cleanup/recovery work; fresh hosted booking concurrency/security/admin-MFA tests without unapproved DDL; maximum-size ingress/egress/load/soak and restore proof; signed iOS/Android build/install/device matrix; provider/legal/privacy activation decisions; owner deployment approval. **Do not label the application production-ready while these remain open.**

## Exact local PowerShell verification commands

From`<repository-root>`; do not run`npm ci` over active services. This audit used`.tools/production-audit-clean` for the install/build/browser checks.

```powershell
$runtime = (Resolve-Path .tools/node-v24.22.3-win-x64).Path
$env:PATH = $runtime + ';' + $env:PATH
$env:CI = '1'
$env:EXPO_NO_DOTENV = '1'
$env:EXPO_NO_TELEMETRY = '1'
$env:NEXT_TELEMETRY_DISABLED = '1'
Push-Location .tools/production-audit-clean
npm.cmd ci
npm.cmd run verify
npm.cmd exec --yes --package=deno@2.9.6 -- deno check --frozen --config supabase/functions/ai-search/deno.json supabase/functions/ai-search/index.ts
npm.cmd exec --yes --package=deno@2.9.6 -- deno check --frozen --config supabase/functions/notification-worker/deno.json supabase/functions/notification-worker/index.ts
npm.cmd run test:e2e
Pop-Location
# Fresh running HTTPS development API required; run fixture suites sequentially:
node scripts/ilocal-device-trace.ts --smoke
node scripts/ilocal-device-trace.ts --avatars
node scripts/ilocal-device-trace.ts
# Explicit loopback alternatives exercise the real hosted backend, not HTTPS/device networking:
node scripts/ilocal-device-trace.ts --avatars-local
node scripts/ilocal-device-trace.ts --full-local
npm.cmd audit --json
Get-FileHash -Algorithm SHA256 supabase/proposals/production-*.sql
# Offline release preflight intentionally blocks unprovisioned targets:
node scripts/verify-environment.ts web
node scripts/verify-environment.ts mobile
```

Skills used: systematic-debugging for boundary/root-cause verification; Supabase for hosted permission/schema inspection; EAS app-stores for guarded profiles/signing/archive preparation. Current official Supabase changelog, Expo EAS and Next standalone documentation were checked. No provider activation, remote build or production migration is implied by these instructions.

## Final synchronization handoff

The implementation is on draft [PR24](https://github.com/pavlospetrides/AppointoSaaS/pull/24); previous and final implementation hashes and both successful run IDs are above. The final documentation-only receipt remains on the same branch and must pass its own current-head CI. [Live branch checks/history](https://github.com/pavlospetrides/AppointoSaaS/commits/fix/onboarding-saves-redesign) resolve that receipt SHA and status; the exact final HEAD is included in the handoff response. No merge, force-push, branch deletion, SQL application, deployment or purchase occurred.

A refreshed post-push real authenticated HTTPS media suite passed14/14 again, with protected-data preservation. The served iOS bundle/HTTPS readiness and configured-private-value scan passed; runtime addresses and QR remain local-only. These checks do not substitute for physical iPhone or signed Android/iOS acceptance. Source/publication scans are bounded evidence, not a penetration-test or OCR claim.

**Production remains NO-GO:** explicitly authorized isolated SQL rehearsal/installation and ledger repair; permanent independent environments/TLS/ingress/load/monitoring; real encrypted backup/restore proof; native identity/signing/runners and signed physical-device matrix; remaining admin-MFA/revocation/provider/legal/retention activation decisions. The20 moderate advisories and committed-development REST race gate are resolved; no corresponding production capacity or physical-device claim is made. Current initial verification, immediate verified-business edits/photos, suspension/reporting, RLS, tenant isolation, private Storage, Calendar and receipt design remain preserved. Roadmap18/21/Stage1.8 unchanged.
