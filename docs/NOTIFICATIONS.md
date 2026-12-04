# Notifications and reliable delivery — Stage 1.4

Implemented only for **CPU Clinic / rantelio development**, `pdraombytacqqseueuvf`. No production configuration, real email or real push is authorized. The founder authorized current main including PR #14; AI implementation/evaluation artifacts and all 51 reservations are preserved. AI quality improvement and additional live evaluation are deferred to Stage 1.7 and pilot preparation; AI stays disabled with database budget zero.

## Architecture and database contracts

The existing `private.booking_record` remains the only booking event/reminder scheduler. Successful booking transactions insert versioned `private.notification_outbox` records atomically with appointments/events. Providers are never called in a booking transaction. The new server-only `notification-worker` Edge Function drives narrow `public.notification_worker(jsonb)` operations granted only to `service_role`; the public wrapper is an invoker over the private implementation. No separate booking scheduler or backend exists.

| Data | Contract |
| --- | --- |
| `private.notification_outbox` | Existing logical event/version/dedupe key; new unique claim identity; pending/superseded/sent/failed lifecycle |
| `public.notifications` | Persistent recipient inbox; unique `(outbox_id,user_id)`; appointment/tenant/audience/kind/timestamps/read state, no message/contact/token payload |
| `private.notification_deliveries` | One email per inbox item and one push per item/device, unique even for null email device; bounded attempts, leases, provider tickets, token snapshot |
| `private.push_devices` | Account/installation/session ownership; up to ten active devices per account; active-token uniqueness; token rotation updates owned installation |
| `private.notification_delivery_evidence` | Append-only redacted claim/outcome evidence, no provider bodies, recipients or credentials |
| `private.notification_settings` | Worker/scheduler gates and independent external email/push gates |
| `private.notification_invocations` | Atomic single-use scheduler nonces; expired nonce cleanup after one day |

All new data tables have forced RLS and explicit denial of direct client and service table access. Privileged implementations use fixed empty search paths. Existing booking, auth, recovery and tenant boundaries are unchanged.

`public.notification_center(jsonb)` is the authenticated, expected-actor-bound interface: `inbox`, `read`, `readAll`, `resolve`, `registerDevice`, `removeDevice`. Strict shared Zod contracts validate client input/output; SQL independently validates payload fields, actor, limits, ownership and current access. Inbox pages default to 20, cap at 50 and cap offsets at 10,000, with indexed ordering. Concurrent new arrivals can shift offset pages; reload gives current ordering. Unread count covers the authorized scope, not just the current page. `readAll` affects only the caller's currently authorized notifications, optionally scoped to a business.

Customer events go to the appointment's customer. Business events go to active owners/managers and the active staff account assigned to that appointment. Fanout rejects more than 100 recipients per job instead of silently truncating. Manual appointments deliver only to authorized business users; private manual contacts are never notification recipients. Business membership/staff authorization is rechecked on reads, deep-link resolution and external preflight; removing access hides historical business notifications.

Expo has an inbox route, navigation bell/unread badge and account link. Web has a global private inbox plus a tenant-scoped dashboard surface. Both reuse existing Greek/English and light/dark components, show loading/empty/error/offline states and retry/pagination controls. Private results are keyed by actor/query, hidden immediately on identity changes and aborted on unmount. Polling is bounded to one minute; mutations invalidate inbox/badge state. Web uses same-origin JSON POST, bounded request bodies, cookie auth and private no-store responses.

## Worker lifecycle and guarantees

1. Claim up to 20 due outbox records with `FOR UPDATE SKIP LOCKED`, a random claim UUID and a 60-second lease. Reclaim expired unstarted work with a new UUID. Merely claiming work does not consume an attempt.
2. Deliver under the same business-first lock order as booking mutations. Recheck lease UUID/expiry after waiting for locks, appointment/event version, reminder eligibility and recipients. Inbox insertion, external-job fanout, delivery evidence and outbox acknowledgement are one SQL transaction. Repeating delivery cannot create a duplicate logical inbox item.
3. In-app errors release the lease and retry after 30, 60, 120 and 240 seconds; the fifth failed processing attempt is terminal. Backoff is exponentially calculated and capped at one hour. A successful in-app job is `sent` only after inbox fanout commits. Obsolete jobs become `superseded`.
4. External claims include only adapters actually configured in the worker and DB-enabled channels. At most four external jobs are claimed per invocation. Disabled channels remain pending. A 40-second execution deadline and 8-second provider deadlines bound work; unstarted leases can recover without exhausting attempts.
5. External `prepare` rechecks latest preferences, actor/tenant/device/session, current appointment version and channel gate, derives a confirmed Auth email or owned device token, records a send attempt and enters `sending`. It never accepts a recipient/body/subject/URL from a client. A 429 or explicit safe retry schedules backoff; permanent rejection fails; five actual attempts are terminal.
6. Timeout, malformed success, ambiguous server error or a crash after `sending` becomes `uncertain`. No blind automatic resend occurs. Provider acceptance and SQL acknowledgement cannot be one atomic transaction. An operator must reconcile uncertain evidence before any separately reviewed retry.
7. Push tickets become `receipt_pending`; query receipts after 15 minutes in batches of at most 20. Missing receipts remain pending; after 24 hours they become uncertain. Receipt polling does not resend a push. Invalid-token evidence deactivates only the exact token snapshot, preserving later rotations. Expired/replaced claims cannot settle sends or receipts.

**Guarantees:** transactional enqueueing and idempotent logical in-app delivery; retries with fenced leases and deduplication. No exactly-once external delivery guarantee. Resend receives a stable per-delivery idempotency key, but provider windows are finite. Expo tickets mean acceptance by Expo and receipts indicate handoff/outcome, not proof the user saw a notification. A version/preference change after external preflight cannot unsend an already in-flight provider request; later attempts are suppressed. Inbox read state persists independently of external outcomes.

## Reminders and time

Preserve the Stage 0.7 policy: schedule a reminder **24 elapsed hours before the UTC appointment start**, only if that instant is still future at booking/rescheduling. This is not a same-local-clock-time calendar-day policy. Display uses **Europe/Nicosia**; crossing spring/autumn DST preserves 86,400 elapsed seconds and may change local wall-clock hour.

Cancellation, rescheduling, completion and no-show canonical transitions supersede pending reminders. A claimed reminder is independently rejected if status/version/start/schedule no longer match. Reminders for appointments already started are suppressed. Rescheduling queues only the replacement version when its reminder instant is still future. No duplicate schedule generator or historical backfill is added. Latest-version checks also suppress obsolete undelivered non-reminder events; a rapid creation/cancellation can therefore show only the current cancellation update.

## Guarded development scheduler

`pg_cron` runs `private.notification_tick()` every minute. `scheduler_enabled` and `worker_enabled` gate invocation. The URL is pinned to the development project. The server key is encrypted in Vault under `rantelio_notification_worker_key`; clients have no Vault access.

Current Supabase pg_net tables are managed by `supabase_admin`; project SQL cannot revoke their default database-role access. The attempted grant-revocation migration is retained in history, but **is not the security boundary**. The final scheduler instead puts only a purpose-bound HMAC signature, timestamp and random nonce in the queue, never the reusable server key. The Edge handler accepts signatures within 60 seconds and atomically admits each nonce once through the service-only worker RPC. Replay returns 409. A database role that sees a queued signature can at most win that same fixed, single invocation; it cannot mint requests, select work/recipients or retrieve private data. Stale queued requests expire safely, leaving outbox jobs for the next tick.

The Edge gateway has `verify_jwt:false` specifically because invocation uses server credentials/signatures rather than user JWTs. Its handler performs authentication before any work and rejects public keys/user JWTs. Direct invocation accepts only the injected default server key in `apikey`; signed scheduler invocation requires no reusable credential in its headers. The request body must be exactly `{}`. Results contain counts only, with no-store and no CORS client access.

Server-only setup:

```powershell
node scripts/notifications-scheduler.ts --enable-development
node scripts/notifications-scheduler.ts --disable-development
```

Enable verifies the pinned target, disabled AI/zero budget/51 retained reservations, external channels off, deployed authenticated worker and signed-only scheduler definition. It stores the existing server key in Vault without printing it. Disabling preserves pending records. No provider credentials are configured by this command.

Official references: [Supabase function scheduling](https://supabase.com/docs/guides/functions/schedule-functions), [pg_net queue credential constraint](https://supabase.com/kb/troubleshooting/database-roles-can-read-request-headers-queued-by-pg_net-ad6357).

## Preferences, privacy and Expo push setup

Stage 1.1 `profiles.preferences.emailNotifications` and `pushNotifications` remain authoritative and independent, default off. They never disable essential in-app booking updates. External preflight rechecks pending jobs against the latest preference. No marketing subscription or marketing consent field is created.

Pinned SDK 58 dependencies: `expo-notifications` 58.1.11 and `expo-device` 58.0.5. Existing Expo Constants, SecureStore and Crypto are reused. The notification config plugin is enabled. `EXPO_PUBLIC_EAS_PROJECT_ID` supplies an approved EAS UUID through app.config.ts; no fake project, bundle ID or credential is generated. `EXPO_PUBLIC_PUSH_REGISTRATION_ENABLED` defaults off.

After separate founder approval, configure the actual EAS project, Android package/iOS bundle identity and FCM/APNs credentials; create a compatible native development build and validate on physical Android/iPhone. Expo Go Android does not support remote push. No expo-dev-client/build/signing resource was needed or created in this stage.

The screen explains appointment notifications and generic lock-screen content before an explicit OS permission action. Denial leaves the inbox usable and deactivates stale registration. Provisional iOS permission is consistently supported. Existing permission permits reconciliation without another prompt. Native registration requires a physical device, approved project ID and authenticated expected actor; server binds tokens to the live Auth session and owned installation. An opaque installation UUID is held in SecureStore. Multiple devices, repeat registration, rotation and token uniqueness are supported. Preference changes, foregrounding and token rotation reconcile registration. Logout and an explicit login account switch remove the old device registration; expired/revoked sessions cannot receive future deliveries.

Push content is only the Rantelio title, a localized generic appointment-update sentence and opaque notification ID. No customer name, contact, service, notes or appointment date is placed on the lock screen. Taps resolve the ID through authenticated authorization again. Customer details use the existing protected appointment route; business details open the configured trusted web origin and its protected tenant calendar. Provider data never supplies a navigation URL.

Server gates also default off: `NOTIFICATION_PUSH_ENABLED`, `EXPO_ACCESS_TOKEN` and DB `push_enabled`. Never enable them until founder-approved credentials and physical-device acceptance. No real push was sent.

Official references: [Expo registration/permissions](https://docs.expo.dev/versions/latest/sdk/notifications/), [Expo setup](https://docs.expo.dev/push-notifications/push-notifications-setup/), [tickets and receipts](https://docs.expo.dev/push-notifications/sending-notifications/).

## Transactional email setup

Recommended provider: **Resend**, behind the small server-only `Provider` interface. Its development free tier currently allows 3,000 emails/month with a 100/day limit; recheck pricing before activation. REST integration avoids adding a vendor SDK or coupling booking logic to a provider. All acceptance uses explicit `MockProvider` injection, with no external delivery.

The adapter uses localized text templates for confirmation, cancellation, rescheduling, reminders and status updates, validates recipients and passes a stable delivery UUID as the provider idempotency key. Only the server derives a confirmed account email. Templates contain no private booking details; users sign in to Rantelio to see updates. No client-supplied recipient/message input or unrestricted send endpoint exists.

After separate founder authorization, verify an owned sending domain and sender, configure server-only `RESEND_API_KEY`, `NOTIFICATION_EMAIL_FROM`, `NOTIFICATION_EMAIL_ENABLED=true`, then set DB `email_enabled=true`. These are Edge secrets only; never `EXPO_PUBLIC_*`/`NEXT_PUBLIC_*`. No account/subscription/domain purchase, domain setup, real sending key or email send was performed. No SMS or campaigns.

References: [Resend pricing](https://resend.com/pricing), [send API](https://resend.com/docs/api-reference/emails/send-email), [24-hour idempotency window](https://resend.com/docs/dashboard/emails/idempotency-keys).

## Verification and limitations

Acceptance evidence is recorded in [STATUS](STATUS.md). Deterministic provider, native UI and browser tests accompany SQL security assertions and `scripts/notifications-cloud.ts` actual hosted worker/inbox/concurrency tests. Optional `--edge --scheduler --browser` verifies deployed auth, actual signed cron delivery and actual Next/Expo sessions with invocation-owned synthetic data and explicit mock providers. It restores flags, verifies preservation hashes of the existing non-synthetic Auth/profile/session and all AI settings/reservations, and removes only invocation-owned fixtures. Append-only fixture cleanup uses guarded transactional trigger disabling scoped to owned rows; no reset is performed.

Final acceptance: `npm run verify` passed (251 shared/tool tests, 35 native tests, builds/exports, Expo Doctor 20/20); complete `npm run test:e2e` passed 84/84 with all original 76 unchanged. `node scripts/db-cloud.ts verify` passed 779 SQL assertions, 41 matching migrations, generated types and advisors. Hosted `--edge --scheduler --browser` passed 66 checks with mock providers, plus a separate rollback queue inspection proved no reusable credential is queued. Frozen Deno checks passed for both functions; exposure scans passed across 186 public artifacts. Development worker version 2 and signed in-app scheduler were actually exercised. The initial 82/84 browser run exposed a new-test Greek label mismatch; corrected focused 8/8 and final 84/84 runs passed without weakening assertions.

The founder explicitly authorized preserving the pre-existing non-synthetic Auth account while running scoped migrations/tests. Its ID is held only in ignored local `SUPABASE_DEV_PRESERVED_AUTH_IDS`; unrelated non-synthetic accounts still block hosted tooling. Preserved accounts are never classified as synthetic fixtures.

Physical-device push, actual FCM/APNs/Expo delivery, real Resend delivery/domain reputation and production activation remain **separately unverified**. Unit fixtures demonstrate provider behavior, not real provider acceptance. AI quality remains below the recorded target (strict 24/41, holdout 12/16); the post-holdout budget correction has offline evidence only. Further AI quality/live evaluation is founder-deferred to Stage 1.7/pilot preparation.

## Safe activation, monitoring and rollback

Development scheduler/in-app delivery may run with external gates off. Monitor private outbox/delivery states, cron run status, redacted Edge counts and append-only evidence. Investigate failed/uncertain deliveries without printing tokens, emails or credentials. Read-only inspection must not retry an uncertain provider outcome.

For rollback, disable `scheduler_enabled` first, optionally `worker_enabled`, and independently set `email_enabled`/`push_enabled` and Edge external flags false. This stops further calls without deleting appointments, inbox history, tickets or evidence. Roll back application/Edge code only to a compatible reviewed version. Preserve applied migration history and repair schema forward; never reset/drop the hosted database or clear the AI ledger. A pg_net extension upgrade may retain broad managed grants; security continues to rely on signed single-use invocation, not ineffective revokes. Production, real delivery, Stage 1.5 and merging require their own authorization.
