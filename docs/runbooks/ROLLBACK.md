# Rollback gate

Prepared only. An application rollback, traffic switch, restore or SQL execution requires separate authorization. No automatic down migration or deployment is enabled.

Record the last accepted API artifact digest/commit, signed native build, public environment identity, private secret version references and compatible schema contract. Disable unsafe writes/provider jobs first when an incident requires containment. Inspect live state and preserve data/history before selecting a recovery action.

Roll back application traffic only to an artifact compatible with the installed schema and current clients. Never remove RLS, overlap exclusion, moderation, suspension checks, session fences or append-only history to restore apparent availability. Keep pending operation identities; an empty read is not proof that a write failed.

Media tombstones permanently fence retired UUIDs. The prepared SQL rollback refuses downgrade once retired IDs exist; retain fencing and roll forward then. Do not purge tombstones on an arbitrary TTL or run list-only cleanup against live uploads.

A restore uses a separately approved empty isolated target and verified encrypted artifacts; never restore over current development or production. Follow [BACKUP_RESTORE](BACKUP_RESTORE.md), reconcile Auth/Storage/managed objects, verify integrity/security and customer/manual journeys, then seek traffic-promotion approval. Preserve the source and recovery evidence until the approved retention deadline.
