# Backup and restore release gate

Current preparation: [DATABASE_RELEASE.md](DATABASE_RELEASE.md) supplies native PostgreSQL17/age command templates, source/target isolation, restore review boundaries, costs and the exact SQL manifest. No real backup/restore is claimed. Recovery keys, a reviewed Storage export/import harness, provider-compatible Auth/Vault handling and an approved isolated hosted target remain required.

Status: prepared, **not rehearsed**. No backup provider was purchased, scheduled or activated. No hosted restore, SQL application, local database, Docker or WSL was used. The current CLI dump implementation invokes a container, so its default recipe is incompatible with this repository?s no-Docker workstation rule; use an approved external secured runner or a separately reviewed native export, not an unannounced local stack. [CLI dump behavior](https://supabase.com/docs/reference/cli/supabase-config). Production remains NO-GO until an isolated restore succeeds with measured RPO/RTO and owner-approved retention.

Assign an operator, incident contact, approved RPO/RTO, retention and deletion policy. Inventory the actual Supabase plan's backup/PITR entitlement rather than assuming Free-plan recovery. A database backup alone does not include Storage object bytes or all external provider settings. [Supabase backup scope](https://supabase.com/docs/guides/platform/backups). A version-controlled migration ledger is not a data backup.

For an authorized backup, use a secured runner and approved tooling matching the hosted PostgreSQL major version. Review the current Supabase backup/restore procedure and managed Auth/roles restrictions before export. Keep the connection string in secret storage; never place it in shell arguments, git, screenshots or logs. Do not copy production data into development. Exclude API secrets from configuration exports; record references and rotation procedures instead.

Required separately encrypted artifacts: roles; schema; transactional data; Auth export/recovery material (do not duplicate Auth rows in two restores); Storage inventory with bucket privacy/limits and per-object byte counts/checksums; actual Storage objects; configuration/cron/provider references with schedules disabled. Include all application schemas, append-only booking history, fences, policy/permission definitions, sequences and migration ledger. Verify snapshot consistency between database attachments and Storage inventory; record snapshot times and reconcile changes during export. Export Storage through authorized APIs, never by editing `storage.objects` rows.

Encrypt each artifact using an approved authenticated-encryption tool and controlled recipient keys before off-host storage; `.age` is the prepared artifact convention. Keep recovery keys separately and test operator access. The offline verifier checks completeness, containment, byte counts and SHA256 of ciphertext. It does **not** certify encryption, decryptability, snapshot consistency or successful restore. Test fixtures are explicitly synthetic and are not represented as backups.

`manifest.json` format:

```json
{
 "version":1,
 "sourceProject":"pdraombytacqqseueuvf",
 "createdAt":"2026-12-29T12:00:00Z",
 "encryption":"external-authenticated-encryption",
 "keyReference":"approved-vault-reference-without-key-material",
 "artifacts":[
  {"part":"roles","path":"roles.age","bytes":123,"sha256":"REPLACE_WITH_64_LOWERCASE_HEX"}
 ]
}
```

The example is intentionally incomplete and fails verification. Supply one artifact each for `roles`, `schema`, `data`, `auth`, `storage-inventory`, `storage-objects`, `configuration`, with real counts/hashes. Avoid personal information in filenames and key references.

```powershell
node scripts/backup-readiness.ts verify 'D:\approved-encrypted-backup'
```

An actual restore requires explicit authorization and a newly approved, empty, isolated hosted project. Never restore into the source project, current development or an occupied staging project. `restorePlan` enforces reviewed target identities and emits a plan only; it cannot execute SQL. Current targets remain unprovisioned, so planning is blocked until approved configuration exists.

Rehearsal order: verify all artifacts offline; approve empty target and cost; recover keys in secure runner; review managed roles/Auth ownership and destination-specific secrets; restore schema then data/Auth exactly once using provider-approved tooling; upload object bytes through Storage API and reconcile metadata with attachment identities; verify sequences, functions, search paths, ACLs, RLS, tenant isolation, private buckets, constraints and migration ledger. Managed-schema custom triggers/policies, migration history and any Vault/pgsodium recovery keys need separate provider-specific review; do not assume the default export includes them. [Supabase restore requirements](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore). Keep cron/provider delivery disabled until explicitly approved; never restore source cron credentials. Verify sample object checksums, signed-URL access, replacement/deletion, customer/manual booking concurrency, idempotency, Auth refresh/MFA/revocation and authoritative readback. Measure duration and accepted data loss against RTO/RPO. Record artifact hashes, target, tool versions, counts and sanitized results.

Only after acceptance may the owner approve traffic promotion and provider activation. Rollback means restoring prior application traffic/configuration against a compatible intact schema, or promoting a separately verified recovery target with approval. Do not delete history, remove overlap/RLS constraints or run automatic down migrations. Retain the source and evidence until the approved recovery retention period ends; remove rehearsal data only under a separately reviewed destruction plan.
