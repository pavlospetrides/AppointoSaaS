# Security, privacy, QA and release gates

## Threat model and controls
Actors: anonymous visitor, customer, staff, manager, owner, platform admin, malicious tenant, stolen session, abusive AI user. Protect private appointments/contact details, staff schedules, membership changes, credentials, moderation and integrity of bookings. Enforce RLS and grants with server-derived identity and current membership; never trust a client business ID, role, price or status. Restrict elevated functions to exact operations; qualify SQL identifiers, review search_path, revoke PUBLIC execute, deny direct mutation of booking/schedule tables. Admin privileges separate from tenant membership and self-signup. Test permission downgrades and disabled accounts. No shared cache of private data. Use parameterized queries, input bounds, CSRF/origin protection on web mutations where relevant, safe redirect allowlist, secure cookies, rate limits and redacted errors.

Auth: verified email/password and recovery initially, secure session storage, logout cleanup, token refresh, deep link allowlist; optional social later. Admin MFA before pilot, sensitive admin actions reason + confirmation, append-only audit. Business invites expiring single-use hashed tokens. No production service-role key in normal web/mobile sessions. Protect Storage path and file MIME/size; remove EXIF metadata when feasible, safe images only, no executable uploads. Business drafts not public.

## Privacy
EU-region backend proposed; assess actual processor/data transfers, terms, retention, purpose, legal basis, privacy notice and deletion/export before real user pilot. No blanket GDPR-compliance claim. Document lawful retention of booking/audit records and pseudonymize/delete where applicable, restrict manual phone details and push tokens. No health/clinical data in MVP; gate healthcare separately. Optional location only with consent/manual fallback. Transactional notifications distinct from marketing opt-in. Avoid sensitive push content and unnecessary AI logging. No production data in seed, CI or screenshots. Account deletion in app and web support path; verify store policies at release. Founder approves legal copy and provider contracts; seek professional review as appropriate.

## Tests and CI
Root lint/typecheck/unit/build; SQL migrations fresh local replay, RLS/grants and concurrent integration; Playwright web E2E and Maestro mobile flows on actual device or simulator. Test loading/empty/error/offline, accessibility (screen readers, touch targets, contrast), English/Greek layouts, daylight saving, flaky networks, retries, expired sessions, cross-tenant access, overlapping booking and schedule changes, stale prices, reschedule rollback, push permission denial. No fake pass for unrun tests. CI artifacts redact PII and secrets. At stage gate, record command, date, exact result, commit, test environment, skipped tests and reason. No real paid/live integration tests without explicit authorization.

## Notifications
Appointment mutation and event/outbox atomic; worker claims jobs with lease and bounded retries, dedupe key per event/recipient/channel, retry on transient errors, dead-letter/alert after cap. Verify status/version before sending reminder; skip cancelled/rescheduled stale events; invalidate tokens for permanent errors. Expo push tickets and receipts not delivery proof. In-app inbox authoritative; email provider selected by founder; no SMS required. Worker uses restricted credentials and secret-authenticated scheduler.

## Release checklist
- Separate local/staging/prod; reviewed forward migration with verified backup/restore and rollback plan.
- Build web preview and signed native preview for Android/iOS; test on real devices, no assumption iOS works based on Android.
- Store metadata, screenshots, permissions, privacy declarations, deletion, support contact, review instructions and test account (synthetic). Check current store eligibility/review rules.
- Verify brand/domain, business onboarding terms, pricing/payment-at-venue, no misleading verification. Monitor availability latency, booking conflicts, errors, notification failures, AI cost; incident procedure, kill flags and support owner.
- Pilot consenting Limassol providers; record real feedback and defects, do not report fabricated traction.
- Only founder authorizes paid accounts, remote changes, production release and store submissions. Stage 2.0 prepares release; release itself separate explicit approval.
