# Privacy-safe monitoring

Founder2026-12-11 decision: preview and development share pdraombytacqqseueuvf. Label application events by logical environment, but treat database metrics, queues and quotas as shared; do not infer per-environment backend isolation. Separate restore rehearsal remains deferred pre-production work.

Implemented locally: `GET /api/health` is no-store process/configuration health. It returns200 only when public auth configuration matches an approved environment; otherwise503. The body contains status and `database: not_checked` only. It never queries customer data or establishes database readiness. Actual Supabase connectivity, migrations, auth and booking smoke remain separate operator gates.

Next's `instrumentation.ts` emits structured `web_request_failed` events through the existing platform console. `safeOperationalEvent` constructs only allowlisted event/environment, a newly generated UUID and optional bounded duration. It discards raw exceptions, request URLs/headers/bodies, account/tenant/device IDs, IPs, cookies/tokens, email/phone, booking details, AI prompts/replies and signed artifact URLs. Correlation UUIDs are generated internally, never copied from untrusted headers. No external collector, analytics/crash SDK, replay recording or additional tracking service was added. A matching `native_request_failed` event contract is prepared; native crash collection/alert delivery is not implemented or claimed.

The hook's event is privacy-safe; it does not suppress framework/provider default logs. Before exposing any preview, inspect actual platform logs and apply access/retention/redaction controls. Framework diagnostics, stack traces and provider request logs can contain sensitive fields. Never upload raw logs automatically as release evidence. Inspect/redact locally before sharing; default seven-day restricted operational retention is a proposal pending founder/legal approval, not a configured provider policy.

After authorized preview deployment, the operator should configure built-in provider monitoring and an approved alert channel. Proposed checks/thresholds (not yet active):

| Signal | Proposed trigger | Action |
|---|---|---|
| HTTPS `/api/health` | Two failures one minute apart | Check deployment/configuration and provider status; do not infer data loss |
| Web request error rate | >1% for5minutes, minimum20requests | Compare reviewed deployment and sanitized events; rollback if confirmed |
| Booking latency/conflicts | p95>2seconds for10minutes, distinguish expected slot conflicts | Inspect aggregate database timings/locks and actual user failure; no booking payload logs |
| Notifications | Queue age>10minutes, terminal/uncertain attempt count increases | Inspect aggregate jobs; preserve idempotency, external providers remain disabled |
| Backup freshness | No verified recovery point within approved RPO | Investigate approved recovery objectives; production remains gated by deferred restore rehearsal, which is not a completed preview test |
| Database resource/connection saturation | Sustained provider warning | Review query/connection aggregates and approved capacity; no automatic paid upgrade |
| Safety flags | Any AI enabled/budget>0, real email/push or retention enabled | Stop release and investigate with owner; no provider test call |

Keep monitoring account/channel, escalation owner, check interval, active alert delivery test and log-retention settings in protected operations records. No recurring automation/service is created by this runbook. Do not run synthetic writes from a public health probe. Read-only aggregate inspection must use the exact approved environment; development tools remain pinned. Actual alert delivery, hosted log review and native device diagnostics are pending acceptance evidence.
