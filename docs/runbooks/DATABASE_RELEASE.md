# Database release preparation — 2026-12-30

**Prepared SQL, not authorized to execute. Production NO-GO.** Base: draft PR24 `c57b8689155a95ae6d79a84c6b063c13b71b5710`. Commit/push to draft PR24 was authorized2026-12-31; hosted DDL/DML, migration repair, export, restore, infrastructure purchase, merge and deployment remain unauthorized. SQL inside a transaction that later rolls back is still SQL application and requires separate authorization. [Concise owner-action checklist](DATABASE_OWNER_CHECKLIST.md).

## Confirmed baseline and decisions

Fresh [read-only reconciliation](../evidence/production-readiness/schema-reconciliation.json) matches185 function definitions/ACLs,54 table RLS/grant sets,323 constraints,21 policies and bucket configuration. Hosted development `pdraombytacqqseueuvf` is healthy, PostgreSQL17.12, organization Free.55 recorded/56 local migrations; only `20261215072705_owner_extended_professional_hours.sql` is unrecorded **and already installed**. Never run that file again on this project. Already installed professional-photo/description/published-edit/event-trigger/post-approval proposals must also be skipped. Definitions, not ledger absence alone, determine installed state.

[Fresh release inventory](../evidence/production-readiness/database-release-preparation.json) records eight FK coverage gaps, no `readiness_*` indexes, no tombstone table/recovery capability, four unchanged reserve/commit functions, private5MiB media bucket and intact appointment GiST exclusion. Row estimates of `-1` mean unknown, not empty. No user rows, credentials or object bytes are exported in this evidence.

**New confirmed P2:** `private.management_intents_pending_actor` covers only `WHERE NOT acknowledged`. It does not cover the actor FK for acknowledged rows. The unapplied FK proposal/rollback now include a full actor index, increasing seven to **eight**. The wider schedule index `(business_id,location_id,staff_id,...)` also cannot replace a leading `(business_id,staff_id)` index. No uniqueness, authorization or booking constraint changes are proposed. Ordinary index creation blocks writes; current small development sizes do not prove production suitability.

## Safe commands available now

Repository root, PowerShell; these do not execute SQL files or change hosted data:

```powershell
$env:PATH = (Resolve-Path .tools/node-v24.22.3-win-x64).Path + ';' + $env:PATH
git rev-parse HEAD # compare against the reviewed PR24 release-preparation commit
node scripts/verify-sql-release.ts # verifies65 migration/proposal +3 release files, no connection
node scripts/schema-reconcile.ts # explicit pinned development, BEGIN READ ONLY; local evidence refreshed
npm.cmd exec -- vitest run scripts/verify-sql-release.test.ts scripts/schema-reconcile.test.ts scripts/backup-readiness.test.ts scripts/media-cleanup-job.test.ts
```

The reconciler fails on drift and never repairs history. Once a future approved schema changes, capture/review a new baseline instead of weakening comparisons to pass. `supabase/release/inspect.sql` is a reusable read-only inventory; it reports state, not a pass/fail assertion. It conservatively reports FK gaps without full nonpartial leading indexes; review equivalent indexes before proposing duplicates. This release's eight gaps were independently reviewed.

## SQL order and hashes

The canonical LF [65-file manifest](../evidence/production-readiness/remediation-sql-manifest.json) is authoritative. `sql-manifest-windows-original.json` is historical CRLF evidence, not an installation manifest. Verify the manifest itself against the reviewed Git artifact/independent approval record; a matching SQL+modified manifest alone is not trust.

Existing development: **skip all installed files**. Future authorized history repair records the extended-hours version only after independent definition review; it must not execute migration content. CLI3.4.0 help was checked; `migration repair --status applied 20261215072705 --remote=pdraombytacqqseueuvf` is the proposed metadata-only operation, **not run**. Require backup, approved expected ledger diff (55→56 only), and retained source checksum `b7181499fa24b1094d3ca6d9b01a81f77ca6a9baee2451756a14f197e205def2`. Do not issue `db push`, `db reset` or blanket repair. If a repair were mistakenly recorded, stop for review rather than automatically marking installed SQL reverted.

Empty isolated hosted target: initialize the Supabase-managed baseline and required extension locations, then56 local migrations in filename order, then this explicit sequence. A restored current baseline **skips** steps1–5 and migrations; never combine schema restoration with migration replay.

| Step | File in `supabase/proposals/` | SHA256 | Existing development |
|---|---|---|---|
|1|`20261222120000_professional_profile_photos.sql`|`b5194cca86c17b92b737e8a801c2c7f0c50d80c0bf5a145cf54f5eaccb1d2671`|Installed; skip|
|2|`onboarding-optional-description.sql`|`768be18addd6759055bd492b8cd83fda909a9db33a24fefb9daebff7285d978d`|Installed; skip|
|3|`published-business-updates.sql`|`66890fb8d177803e57eabe3407d78c3871466875dfeee17714f85f394b286671`|Installed; skip|
|4|`restrict-event-trigger-execution.sql`|`bf6f63860f12692199a2e865ce8621356d506c62ac2f254d9d6cfff9827a09e6`|Installed; skip|
|5|`post-approval-business-edits.sql`|`3c0a97125bb4e1fc5c15b1de8c2adf85bb22185d16dda2f0b50041febe543a07`|Installed; skip|
|6|`production-media-cleanup-fence.sql`|`b01f53be76052f605c995d5112ae470ac640216294cb36e32e4d7e044e4c949c`|Unapplied|
|7|`production-fk-indexes.sql`|`dbc6a3f3cb0a942ac840242687183456ec93ef7a296a8ab81487f2fd5eebdc63`|Unapplied; revised eight indexes|
|Rollback6|`production-media-cleanup-fence.rollback.sql`|`11355f9b9f6bd52d16b498c11d1712115f6d82a856df47e68046fa624f71ecbe`|Conditional only|
|Rollback7|`production-fk-indexes.rollback.sql`|`16ef61f0b355cebbdb3f3b59d39d3c5ceb246fd0f5419c42aadefea571fe658b`|Only proposal-owned indexes|

Additional prepared files (not migrations; checksums also in the fresh release inventory):

| File in `supabase/release/` | SHA256 | Purpose |
|---|---|---|
|`inspect.sql`|`ec83d750b308b4ebf8d75be029c5528fbd38354d51002e763b683915afb0db51`|Read-only pre/post inventory|
|`fk-indexes.concurrent.sql`|`ba9d511a25f662783525207fbdff0ef89c83074bb80b5219b9a3a2937d10878f`|Alternative to step7; never both|
|`fk-indexes.concurrent.rollback.sql`|`16a120424b5b7f4692f9d4d1eca7d938ec01350c8ab6c595c881704f31b3de5c`|Nontransactional inverse of concurrent variant|

Never edit guards to accommodate drift. Fresh-target function text may differ (including stored CRLF/LF bodies) from inspected hosted hashes. Stop, compare semantics/ACLs, and prepare a separately reviewed target-specific guarded proposal/rollback if needed. No fresh-target replay/compilation is claimed. `http` is not installed in the current inventory; new installs must use `extensions`, per the [December2026 change](https://supabase.com/changelog/http-extension-install-extensions-schema). Preserve existing `btree_gist`, `pgcrypto`, `uuid-ossp`, `pg_cron`, `pg_net`, Vault and platform extensions in their inspected schemas; do not activate jobs/secrets while bootstrapping.

## Isolated rehearsal — future authorization required

Use a **new explicitly approved hosted project**, same PostgreSQL major/platform extensions/region, with synthetic fixtures only. No Docker/WSL/local database or self-hosted Supabase. A separate data-bearing restore drill requires privacy approval; it is not the synthetic SQL rehearsal. Do not select another existing project automatically. Reject the source project, occupied staging/production and unreviewed host/user/service mappings. Provisioning/configuration and all target SQL require explicit approval first.

The secured operator must preconfigure a libpq service `rantelio_rehearsal` in a protected `PGSERVICEFILE`, using the exact reviewed direct host `db.<approved-ref>.supabase.co:5432` or dashboard-provided **session** pooler with user `postgres.<approved-ref>` (not transaction pooler6543). Pin `sslmode=verify-full` and the reviewed CA. Supply password through protected `PGPASSFILE`/secret injection, never command-line URLs or transcript output. Compare the service file's host/user/port to the approved project record and dashboard; `current_database()='postgres'` does not identify a Supabase project. Ensure no alternate environment host/user override is present. Verify target identity/emptiness and deny source credentials before every mutating command.

```powershell
# TEMPLATE ONLY: stop here until target, budget and SQL execution are approved.
throw 'NOT_AUTHORIZED: isolated target and SQL application approval required'
# Run remaining commands manually only after the recorded approval.
$targetRef = Read-Host 'Approved isolated project reference'
if ($targetRef -notmatch '^[a-z]{20}$' -or $targetRef -eq 'pdraombytacqqseueuvf') { throw 'Unsafe target' }
function Invoke-RehearsalSql([string]$file) {
    # Operator must first verify the protected service mapping matches $targetRef.
    & psql -X --no-password --dbname=service=rantelio_rehearsal --set=ON_ERROR_STOP=1 --file=$file
    if ($LASTEXITCODE -ne 0) { throw 'SQL failed; stop and inspect sanitized logs' }
}
Invoke-RehearsalSql supabase/release/inspect.sql
# Only on an approved EMPTY target, after managed-baseline and job/secret review:
Get-ChildItem supabase/migrations/*.sql | Sort-Object Name | ForEach-Object { Invoke-RehearsalSql $_.FullName }
$installedAfterMigrations = @(
 '20261222120000_professional_profile_photos.sql', 'onboarding-optional-description.sql',
 'published-business-updates.sql', 'restrict-event-trigger-execution.sql', 'post-approval-business-edits.sql'
)
$installedAfterMigrations | ForEach-Object { Invoke-RehearsalSql ('supabase/proposals/' + $_) }
# Stop for inspected-function hash/ACL/RLS and initial-verification comparison.
Invoke-RehearsalSql supabase/proposals/production-media-cleanup-fence.sql
# Execute and record the race/authorization matrix below BEFORE any worker activation.
Invoke-RehearsalSql supabase/proposals/production-fk-indexes.sql
Invoke-RehearsalSql supabase/release/inspect.sql
```

These files contain their own `BEGIN/COMMIT`. Do not wrap them in an outer transaction or use `psql --single-transaction` to pretend their commits were rolled back. `ON_ERROR_STOP` plus connection closure rolls back an unfinished failed transaction. Plain `psql -f` does not populate Supabase migration history; after successful independent fresh-target verification, prepare a separate approved ledger-registration step from the exact successful56-file manifest. Never use blanket history repair on the existing source.

### Recovery fencing review and required acceptance

Four reserve/commit MD5 guards match the current hosted functions. Each retains `private.require_media_owner`, which locks the business and verifies active owner membership, actual Auth session/user, email confirmation, ban/deletion and privacy-deletion state. Fencing is **business+media UUID**, independent of extension. New definer RPCs use empty search paths and service-only grants; tombstones have RLS and no direct client/service-role table grants. Initial admin verification and immediate verified-business edits/photos stay intact.

Claims lock business first, skip locked businesses, refuse attached paths, persist retirement before deletion and re-enqueue late writes. Workers must call **claim → Storage API remove → acknowledge**, never list→delete or SQL manipulation of `storage.objects`. Deletion failures remain queued; retry bounds/monitoring are required. No arbitrary tombstone TTL/purge is safe. Configure production recovery as mandatory only after capability1, compatible API/clients and worker acceptance; no legacy worker may run alongside it.

Use actual separately authenticated ownerA/ownerB sessions and target-only synthetic business/professional fixtures. Existing acceptance scripts pin development and must **not** be pointed at another environment by editing/removing guards; a reviewed target-aware harness is still required. Capture request IDs/stage/status/error codes, counts and object checksums without tokens or private payloads. Required matrix:

| Scenario | Required authoritative result |
|---|---|
|Fresh JPEG/PNG logo/cover/professional; committed response lost|Exactly one attachment; recovery `committed`; retry resolves same identity|
|Active reservation, no attachment, normal reconcile|`active`; no UUID rotation or second transfer|
|Expired/absent reservation, missing local file or explicit cancellation|Positive `retired` proof, fresh authoritative absence, then persist one new identity before transfer|
|Two sessions: commit wins business lock before retirement|Recovery sees `committed`; attachment/object kept|
|Retirement wins before reserve/commit, including different extension|All late reserve/commit calls return `MEDIA_OPERATION_RETIRED`/409; zero attachment|
|Storage write finishes after retirement/delete|Claim re-enqueues late object, deletes through API, acknowledges; no orphan after drain|
|Two cleanup workers, attached path, failed/timeout deletion|Never delete attached media; safe repeated removal; no acknowledge on failure|
|OwnerB, forged/revoked/expired/mismatched owner session, suspended business|Denied; no reservation, attachment, tombstone or Storage mutation|
|anon/authenticated directly call recovery/claim/capability or read tombstones|Denied; service-only RPC ACLs and table restrictions confirmed|
|Replacement/deletion/restart/public read|Verified photos immediately visible, old object eventually removed, no duplicate; initial approval policy preserved|

Exercise both lock orders with two independent database/API connections and barrier-controlled fixture operations. Repeat HTTP timeout/cancellation/restart tests and signed iPhone/Android tests. A structural unit test is not runtime SQL or race evidence.

### Rollback and indexes

Before any rollback: stop target uploads/API mutations and cleanup workers; verify no active transactions/leases and capture evidence. The fence rollback is permitted **only if `private.media_tombstones` is empty** and all clients/worker requirements are coordinated. Never remove the `RETIRED_IDENTITIES_EXIST` guard or delete tombstones to pass it. Once any identity is retired, **keep the fence and roll forward**; reverting to an old API that ignores it is unsafe. On an empty-fence disposable target, run the prepared rollback, compare all four original definitions/ACLs and absent new objects, then reapply and test. In a separate synthetic retired-ID case rollback must fail atomically with the fence intact. No forced down migration is a release strategy.

```powershell
# FUTURE APPROVED, QUIESCED, DISPOSABLE TARGET ONLY; same guarded service/helper above.
Invoke-RehearsalSql supabase/proposals/production-fk-indexes.rollback.sql
# Only with positively verified zero tombstones and coordinated clients/workers:
Invoke-RehearsalSql supabase/proposals/production-media-cleanup-fence.rollback.sql
```

Eight ordinary indexes and their rollback are transaction-wrapped, lock timeout3s/statement timeout60s. Review fresh production table sizes, locks, available disk/WAL, write rate and equivalent valid indexes first. For large/busy tables, the prepared **nontransactional** `supabase/release/fk-indexes.concurrent.sql` has the same eight definitions, session-level3s/60s bounds and its own checksum above; its deadlines still require target-specific review. Use `Invoke-RehearsalSql supabase/release/fk-indexes.concurrent.sql` **instead of** the ordinary step7 only after separate approval. Its matching inverse is `supabase/release/fk-indexes.concurrent.rollback.sql`. Do not execute both variants. Build one at a time, inspect `pg_index.indisvalid/indisready`, and stop on failure. Concurrent failure can leave an invalid index; identify its exact definition before separately approved `DROP INDEX CONCURRENTLY` and retry. Partial progress is not atomic; inspect which names actually exist before preparing a bounded rollback subset. Never hide a wrong/invalid existing index with `IF NOT EXISTS`. Concurrent creation/drop cannot run inside a transaction. Index rollback removes only the eight `readiness_*` names, never integrity/GiST/unique indexes. [PostgreSQL index behavior](https://www.postgresql.org/docs/17/sql-createindex.html).

## Encrypted backup and independent restore

See [BACKUP_RESTORE](BACKUP_RESTORE.md) for the seven-artifact manifest and isolation verifier. **No real backup, decryption or restore has been performed.** This machine has no `psql`, `pg_dump` or `age` in PATH. Prepare native PostgreSQL17 client tools and reviewed/pinned `age` binaries on an approved secured runner; do not install a database server. No local containers. CLI3.4.0 default dump uses Docker, so the native path below avoids it. No CLI upgrade or `.env` edit was made. CLI help failed inside this repository due to existing `.env.local` parsing; help succeeded from an external directory. Use a clean credential-isolated workspace, not a workaround that changes application environment files.

Suggested targets for owner approval: RPO≤24h, RTO≤4h, daily encrypted offsite backups retained30days, keys separately retained/recoverable. These are **proposals**, not achieved service levels. A small database restore time is not a production RTO. Specify privacy/deletion retention and legal exceptions before activation.

Source credentials are read/export only; target credentials are distinct and never available to source export jobs. DB `postgres`/approved equivalent is needed for full Auth/custom schema export; a service-role API key cannot substitute for database privileges. Use read-only transactions and TLS. Native dumps must include `public`, `private`, migration history, sequence state and separate Auth data exactly once. Restore custom roles/managed Auth/Storage alterations from reviewed provider-compatible definitions, not a blind managed-schema dump. Vault/encrypted Auth material requires separately authorized encryption-root-key handling; without it a full restore is blocked. Do not export plaintext Vault secrets as configuration.

Future source export template (not run): encrypted disposable workspace **outside Git**, ACL-restricted; `PGSERVICEFILE`/`PGPASSFILE` source service `rantelio_backup_source` is separately reviewed. No source freeze is authorized now. Before an eventual consistent database+Storage export, obtain a write-quiescence window or prove an equivalent generation-aware protocol; hold one exported repeatable-read snapshot for all dumps and compare attachment/object inventories before/after. Auth/provider changes also count as writes. A DB snapshot alone does not freeze Storage bytes.

```powershell
# APPROVED SECURE RUNNER ONLY; not executed during preparation.
pg_dump --version # PostgreSQL17, reviewed patch/build
age --version     # reviewed/pinned version + vendor checksum recorded
# Terminal A, keep connection open through all dumps:
psql -X --no-password --dbname=service=rantelio_backup_source
# Within psql:
# BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
# SELECT pg_export_snapshot();
# Keep open; ROLLBACK after Terminal B completes. Never log/export credentials.

# Terminal B: directories and snapshot are operator-approved, protected values.
$snapshot = Read-Host 'Snapshot from terminal A'
pg_dump --no-password --dbname=service=rantelio_backup_source --snapshot=$snapshot --schema-only --schema=public --schema=private --schema=supabase_migrations --file="$securePlain/schema.sql"
if ($LASTEXITCODE -ne 0) { throw 'Schema export failed' }
pg_dump --no-password --dbname=service=rantelio_backup_source --snapshot=$snapshot --data-only --schema=public --schema=private --schema=supabase_migrations --file="$securePlain/data.sql"
if ($LASTEXITCODE -ne 0) { throw 'Data export failed' }
pg_dump --no-password --dbname=service=rantelio_backup_source --snapshot=$snapshot --data-only --schema=auth --file="$securePlain/auth.sql"
if ($LASTEXITCODE -ne 0) { throw 'Auth export failed' }
pg_dumpall --no-password --dbname=service=rantelio_backup_source --roles-only --no-role-passwords --file="$securePlain/roles.sql"
if ($LASTEXITCODE -ne 0) { throw 'Role export failed' }
```

`$securePlain` and `$secureCipher` must be precreated encrypted, restricted absolute directories outside the repository; `$recipientFile` contains approved public recipients only. Global roles are not covered by the exported DB snapshot: freeze/review role changes separately. Review all export warnings and permission errors; partial exports fail the gate. Do not reset source passwords to make an export work. [pg_dump consistency/limitations](https://www.postgresql.org/docs/17/app-pgdump.html).

Before encryption, additionally prepare `storage-inventory.json` (bucket privacy/limits, object keys/bytes/MIME/SHA256, attachment mapping and capture times), `storage-objects.tar` (actual downloaded bytes via authenticated Storage API, same keys/checksums), and `configuration.json` (nonsecret extension/config/job/provider references, separately reviewed managed-schema customizations and restore ordering). These are required inputs, not generated by the commands above. A reviewed Storage export/import harness and configuration/root-key recovery procedure are still required; an SQL dump of `storage.objects` is not an object backup. Never restore Storage metadata using direct SQL. Preserve append-only history and permanent fences. Do not put Auth rows in `data.sql` as well as `auth.sql`.

```powershell
# Encrypt seven actual artifacts; keep keys in a separate vault, never these directories.
$inputs = [ordered]@{
 'roles'='roles.sql'; 'schema'='schema.sql'; 'data'='data.sql'; 'auth'='auth.sql'
 'storage-inventory'='storage-inventory.json'; 'storage-objects'='storage-objects.tar'; 'configuration'='configuration.json'
}
$artifacts = foreach ($part in $inputs.Keys) {
    $cipher = Join-Path $secureCipher ($part + '.age')
    & age --recipients-file $recipientFile --output $cipher (Join-Path $securePlain $inputs[$part])
    if ($LASTEXITCODE -ne 0) { throw 'Encryption failed' }
    @{part=$part;path=($part + '.age');bytes=(Get-Item -LiteralPath $cipher).Length;sha256=(Get-FileHash -Algorithm SHA256 -LiteralPath $cipher).Hash.ToLowerInvariant()}
}
$manifest = @{version=1;sourceProject='pdraombytacqqseueuvf';createdAt=[DateTime]::UtcNow.ToString('yyyy-MM-ddTHH:mm:ssZ');encryption='external-authenticated-encryption';keyReference=$approvedKeyReference;artifacts=@($artifacts)}
$json = $manifest | ConvertTo-Json -Depth 6
[IO.File]::WriteAllText((Join-Path $secureCipher 'manifest.json'),$json,[Text.UTF8Encoding]::new($false))
node scripts/backup-readiness.ts verify $secureCipher
if ($LASTEXITCODE -ne 0) { throw 'Ciphertext integrity verification failed' }
# Record manifest SHA256 in the independent trusted approval/vault record.
Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $secureCipher 'manifest.json')
# Authorized recovery operator on a separate runner, real key access tested:
age --decrypt --identity $approvedIdentityFile --output "$secureRestore/schema.sql" "$secureCipher/schema.age"
if ($LASTEXITCODE -ne 0) { throw 'Decryption failed' }
```

Verify manifest trust first; hash verification alone does not authenticate a substituted manifest. Decrypt **every** artifact with the recovery identity, compare original protected plaintext hashes and restore object checksums; archive manifests/root-key references under restricted access. Never pipe binary encryption/dump output through Windows PowerShell5 text pipelines. After offsite retrieval/decryption and accepted retention, dispose of temporary encrypted volumes under the approved policy; `Remove-Item` alone is not proof of secure erasure. No sensitive artifact belongs in CI uploads or Git.

Restore requires a separately approved **empty isolated hosted project**, TLS mapping checked as above, source credentials absent and outbound jobs/providers disabled from the start. Use logical restore: a physical clone can immediately run copied cron/webhooks and copies encryption roots; it is not a safe default for an isolated rehearsal. [Supabase clone caveat](https://supabase.com/docs/guides/platform/clone-project). Plan-specific backup retention does not cover Storage bytes. [Supabase backup scope](https://supabase.com/docs/guides/platform/backups).

Exact execution boundary: first inspect roles/schema/Auth exports and produce reviewed target-specific `roles.reviewed.sql`, `schema.reviewed.sql`, `auth.reviewed.sql`, `data.reviewed.sql`, `managed-customizations.reviewed.sql` and `post-restore.reviewed.sql`, with their own SHA256 approval receipt. Remove managed-role recreation/ownership conflicts through explicit review, preserve original encrypted artifacts, and log every reviewed adjustment. Review target Auth version, encryption root, RLS-auto-enable and Auth/application triggers, circular FKs, identity sequences and validated constraints. Do not globally disable append-only/security triggers or weaken constraints to pass. The original source dump is not a guaranteed runnable Supabase restore script. Any narrowly scoped provider-required trigger treatment is target-only, separately reviewed and restored/validated before acceptance; source triggers remain unchanged.

```powershell
# FUTURE AUTHORIZED restore only; helper must map to the approved RESTORE target,
# not the rehearsal/source service. All six reviewed file checksums approved first.
foreach ($file in @('roles.reviewed.sql','schema.reviewed.sql','managed-customizations.reviewed.sql','auth.reviewed.sql','data.reviewed.sql','post-restore.reviewed.sql')) {
    $restoreFile = Join-Path $secureRestore $file
    & psql -X --no-password --dbname=service=rantelio_restore --set=ON_ERROR_STOP=1 --file=$restoreFile
    if ($LASTEXITCODE -ne 0) { throw 'Restore failed; target remains isolated' }
}
# Upload restored object bytes through the reviewed target-only Storage API importer.
# No traffic promotion, schedule/notification activation or source mutation.
```

Root-key recovery, a compatible managed-schema restore plan, Storage harness and empty target are unresolved inputs; these templates must not be described as a completed backup/restore solution. After restore: exact ledger/definition/ACL/RLS/constraint/sequence comparison; zero active overlaps/orphans; all object hashes; Auth refresh/revocation/MFA; two-tenant denial; real JPEG/PNG replacement/deletion; committed customer/manual booking races/idempotency and authoritative readback. Record RPO from snapshot/object agreement and RTO from recovery declaration to accepted journeys. Keep target isolated on any error. Application rollback uses a compatible intact schema; never drop tombstones/history to recover.

## Required access, infrastructure and costs

| Need | Permission / dependency | Current state / indicative USD cost checked2026-12-30 |
|---|---|---|
|Read-only reconciliation|Pinned TLS DB/catalog reader and project read; no service-key exposure|Performed with existing authorized access; no resource purchased|
|Synthetic SQL rehearsal target|Owner-approved new hosted project/ref/region/budget; target DDL role; separate Auth/API credentials|Unprovisioned. Free may be possible within account quotas, but capacity/availability not assumed; no automatic creation|
|Independent restore target|Separate empty project, privacy/data-handling approval, target DDL/Auth/Storage access; outbound restrictions|Unprovisioned; no production data copied|
|Secure runner and encryption|Native PostgreSQL17 clients, pinned age, verified CA, secret store, recovery-key custody, encrypted disk and offsite retention|Missing tools/keys/approved runner; native tools are free, runner/storage/egress costs depend on provider/size|
|Source backup exports|Approved source DB export privileges and server-only read/list/download Storage access; key-recovery authorization|Not performed; API key alone is insufficient for full DB export|
|History repair|Separate SQL/metadata authorization; exact version/file/baseline diff and DB write privilege|Not authorized. CLI scoped-token help lists projects_read/database_pooling_config_read and database_write where ephemeral credentials are needed; least-privilege actual path must be reviewed|
|Production backups|Plan/budget approval, operator/on-call, RPO/RTO, retrieval/decryption/restore proof|Current Free has no included automatic backups; manual encrypted exports required until another approved policy|
|Paid choices, optional|Org owner/billing approval; no activation now|Pro from$25/month with one Micro covered by compute credit; additional project from$10/month; branch$0.01344/hour; PITR7-day add-on$100/month. Taxes/region/compute/disk/egress/offsite costs extra; obtain exact org quote before authorization|

[Current pricing](https://supabase.com/pricing), [backup/restore restrictions](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore). Prices are indicative, not a purchase request or final quote. Native logical export does not require buying PITR; production recovery promises do require demonstrated restore and an approved retention policy.

**Exit gate:** authorization + isolated schema replay/rollback/races + reconciled ledger + authentic encrypted backup retrieval/decryption + full isolated restore with measured RPO/RTO. Until these are evidenced, database release remains **NO-GO**. Existing verification policy, RLS, tenant isolation, Storage privacy, booking exclusion, Calendar and Receipt Printer remain unchanged. Skill used: Supabase for current hosted/read-only catalog and provider procedure review.
