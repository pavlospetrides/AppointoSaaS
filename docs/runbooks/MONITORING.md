# Monitoring gate

Prepared only; no external collector, alert channel, recurring automation or paid service was activated. Development/staging/production must be isolated before production approval; do not infer isolation from labels on a shared backend.

`GET /api/health` is uncached process/configuration liveness, explicitly `database:not_checked`. It must not issue public synthetic writes. Media readiness checks configuration/capabilities; actual authenticated upload/readback remains a separate protected acceptance journey.

`safeOperationalEvent` constructs only allowlisted event/environment, internally generated correlation ID and bounded duration. Never collect raw error objects, request URLs/headers/bodies, cookies/tokens, email/phone, booking contacts, private filenames, image URIs or AI prompts. Framework/provider default logs need separate access, redaction and retention review. No replay/crash SDK is silently enabled.

Proposed thresholds, not active configuration:

| Signal | Trigger | Operator action |
|---|---|---|
| Liveness | Two failures one minute apart | Inspect artifact/configuration and provider health |
| Request errors | More than 1% for five minutes with sufficient sample | Correlate safe stage/status counts; distinguish expected conflicts |
| Media | 403/5xx spikes, unconfirmed commits or aging cleanup | Verify exact session/tenant/origin stage and fenced recovery; no blind retries |
| Booking | Elevated conflict/error rate or p95 latency | Inspect aggregate locks/timing and authoritative inventory |
| Jobs | Backlog age/failed claims increases | Check lease/provider configuration; preserve idempotency |
| Backups | Verified recovery point exceeds approved RPO | Investigate backup and restore evidence |
| Safety flags | Unexpected email/push/AI/retention activation | Stop release and escalate to owner |

Assign an operator, escalation channel, retention/access policy and alert-delivery test before release. Do not put credentials or account identifiers in monitoring evidence. Preserve the prior immutable artifact for a separately approved rollback.
