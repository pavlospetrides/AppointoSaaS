# Deployment gate

Prepared only. No deployment, resource purchase, SQL installation or provider activation is authorized by this document. Current release decision is NO-GO; use the [audit](../PRODUCTION_READINESS_AUDIT.md) and [environment identities](../STAGING.md).

1. Review the exact commit, lockfile, compatible dependency tree and public/scoped private configuration. Run full CI, browser tests, Edge checks and secret/archive scanning. Build an immutable artifact; record its commit and digest.
2. Obtain approval for an isolated staging target, commercially suitable host, TLS/domain and costs. Provision only with separate authorization. Inject secrets through managed storage; never copy development secret files or use build arguments for secrets.
3. Reconcile hosted schema/ledger first. Rehearse approved SQL in isolation, verify guards/permissions and rollback, then obtain installation approval. Do not replay already installed changes. Required media recovery capability must be accepted before release readiness succeeds.
4. Validate maximum supported JPEG/PNG transport, private Storage commit/readback/replacement/deletion and recovery through actual ingress. Validate booking concurrency, tenant authorization, Auth refresh/MFA/revocation, provider flags and restart behavior. A liveness response alone is insufficient.
5. Approve monitoring owner, alert delivery, cleanup schedule, backup/restore proof, retention and rollback artifacts. Native and API contracts must remain backward compatible during rollout. Email/push/AI/destructive retention stay disabled until separately accepted.
6. Only after owner approval promote a verified artifact/configuration to production. Keep the prior compatible artifact and protected source data. No automatic release, migration or provider activation is configured.

`deploy/Dockerfile` and `deploy/nginx-media.conf.example` prepare a Linux Next standalone application and bounded TLS ingress. They were not run on this no-Docker Windows workstation. Default serverless request limits must not truncate the existing file contract; do not lower validation to fit an unapproved host.
