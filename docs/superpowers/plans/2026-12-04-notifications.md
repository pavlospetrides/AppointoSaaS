# Stage 1.4 Notifications Implementation Plan

**Goal:** Deliver private persistent booking notifications through the existing canonical outbox.
**Architecture:** SQL owns event eligibility, leases, inbox fanout, preferences and device ownership. A service-only Edge worker drives bounded SQL claims and server-side provider adapters. Clients use actor-bound RPCs and the existing design system.
**Tech stack:** Supabase Postgres/Edge, TypeScript, Expo SDK 58, Next.js.
**Spec:** prompts/PROMPTS.md Stage 1.4 and founder's attached Stage 1.4 authorization.

## Constraints

- Base eb3572f or descendant; preserve all AI code/evidence and 51 reservations. AI quality deferred to Stage 1.7/pilot preparation.
- Only development pdraombytacqqseueuvf. No Docker, resets, production, real email/push, AI activation/spending or Stage 1.5.
- Preserve booking scheduler, 24-hour elapsed reminder policy, Europe/Nicosia display, original browser assertions and Expo heap correction.
- External delivery defaults disabled; mocks explicit. Never claim exactly-once external delivery.

## Tasks

- [x] Database: add forward migration, `notification_center(jsonb)` actor-bound inbox/read/device operations and `notification_worker(jsonb)` service-only bounded claims, leases, fanout, external preflight/settlement/receipts. Add rollback SQL tests and hosted concurrent acceptance. Verify stale leases, actor/tenant isolation, terminal status/version suppression, opted-out pending delivery and session-bound devices.
- [x] Worker: add standalone frozen Deno config, private invocation authentication, email/Expo adapters and explicit test adapters. Tests cover provider429/timeout/permanent outcomes, generic content, receipts/invalid tokens and retry safety. Use guarded pg_cron/pg_net invocation with server-held credentials, disabled activation gate.
- [x] Clients: add strict shared command/result schemas, abortable actor-keyed resource hook and localized copy; native inbox/navigation badge and explained permission flow; business web surface and same-origin adapter. Test loading/empty/error/offline, read persistence, permission denial, rotation/logout and authorized deep links.
- [x] Acceptance: apply reviewed development migration; actual hosted inbox/worker with owned fixtures and mock external providers; affected SQL/shared/native/browser tests; full verify and full browser suite once; generated types/history/advisors/frozen Deno/exposure checks. Review branch, update NOTIFICATIONS/STATUS/ROADMAP/RESEARCH, commit/push/open PR, never merge.

## Review focus

Expired workers cannot acknowledge; logout/account switch cannot leak tokens/data; provider ambiguity cannot cause blind resends; late receipt cannot deactivate a rotated token; business role removal must hide historical inbox entries. Each receives SQL or hosted coverage.

## Execution rulings and evidence

Founder explicitly authorized autonomous inline execution and current main after confirming PR #14 already merged. No additional plan approval is needed.

Completed: full verify (251 shared/tool, 35 native, builds/exports/Doctor20/20), DB verify (779 assertions/41 migrations/types/advisors), hosted66 plus queue inspection, full browser84/84, frozen Deno and exposure186 artifacts. Review findings corrected. Managed pg_net revokes are ineffective; signed single-use invocation replaces queued server credentials. Existing account and AI51 reservations verified unchanged. Real email/push remain off and unverified.
