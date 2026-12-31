# Isolated release environments

Current status: development only; staging and production are unprovisioned. This document reconciles PR19 preparation with current PR24. The historical shared-preview exception is not a production or independent-staging authorization.

Reviewed identities live in `packages/api-client/src/deployment.ts`. Development is pinned to `pdraombytacqqseueuvf`; release project refs, permanent HTTPS origins, native app identifiers and EAS project UUIDs remain null until supplied and reviewed. Do not select another project automatically or substitute development credentials. Staging and production need distinct projects, origins and app identities.

Use the placeholder templates in `docs/deployment/`. Public variables select an explicit environment/backend mode and exact approved project/origin; private server credentials use matching environment scopes. Never put a server key, database URL or cookie secret in `NEXT_PUBLIC_*`, `EXPO_PUBLIC_*`, git, a build argument or an app archive. Keep real values in approved secret storage. Native release profiles require recovery capability configuration and reject development discovery/tunnels; callback URLs derive from the configured app scheme, without an extra development-scheme allowlist.

Offline verification, without SQL or deployment:

```powershell
node scripts/verify-environment.ts web
node scripts/verify-environment.ts mobile
```

These commands intentionally fail until actual approved settings are supplied. Expo exports and fixture-based configuration tests do not prove a signed native binary. No project, signing account, paid service or deployment is created by preflight.

Before a future authorized staging installation, use the audit's exact SQL order and checksums. Existing development already contains manually installed proposals and an unrecorded extended-hours migration: never replay them. Recovery/cleanup fencing is still a proposal; release API readiness must fail until its capability is installed and accepted. Runtime compilation/rehearsal, rollback and restore execute SQL and remain prohibited until separately authorized, including rollback-only DDL.

Permanent hosting must support the 5 MiB file contract plus multipart overhead. The prepared Next standalone/TLS ingress templates do not activate a host. Default limited-body serverless hosting is blocked; any supported larger-body hosting option needs separate entitlement/configuration and actual ingress/egress acceptance. Production must operate without Expo Go, Metro, a workstation or a temporary tunnel.

See [production audit](PRODUCTION_READINESS_AUDIT.md), [deployment](runbooks/DEPLOYMENT.md), [distribution](runbooks/DISTRIBUTION.md), [monitoring](runbooks/MONITORING.md), [rollback](runbooks/ROLLBACK.md) and [backup/restore](runbooks/BACKUP_RESTORE.md).
