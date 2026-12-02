# Atomic booking engine — Stage 0.7

Stage0.9 management integration is documented in [BUSINESS_CALENDAR](BUSINESS_CALENDAR.md). All five booking operations now accept the optional account-wide recovery token. Successful historical request identities remain replayable; new server-side management intents retain exact payloads privately until explicit resolution. Booking mutation policy, exclusion constraints, customer ownership and completed-cleanup protection remain authoritative.

Implemented only on the founder-pinned **CPU Clinic / rantelio** Supabase Cloud development project, `pdraombytacqqseueuvf`. Stage 0.7 provides the authoritative backend and shared TypeScript adapter; [Stage 0.8 customer booking](CUSTOMER_BOOKING.md) connects both clients. Calendar expansion, payments and notification delivery remain outside this stage.

Stage 0.8 adds optional `expectedActorId` equality assertions for customer mutations, plus `expectedPolicy`, `expectedDurationMinutes` and `expectedServiceName` for reviewed creation. They are part of the canonical idempotency payload. Actor assertions compare to the authenticated session; they never assign customer identity. Reviewed creation values are rechecked under the existing business lock after replay lookup, so an identical uncertain retry can reconcile its original committed response even after inventory changes. A material mismatch returns `PRICE_CHANGED` for fresh review. Public eligible inventory and ownership-scoped history/snapshot search are documented in CUSTOMER_BOOKING.

## Schema and integrity

`public.appointments` stores immutable business/location/service/customer/creator identities, source (`web`, `mobile`, `manual`), unique UUID reference, status, UTC start/end and occupied endpoints, integer EUR cents, duration, preparation/cleanup, service name and booking policy snapshots, optimistic version and cancellation metadata. Staff/start/occupied endpoints may change only through rescheduling; snapshots remain unchanged. Version advances once per successful mutation. Finite endpoints and exact duration/buffer arithmetic are enforced in CHECK constraints. Composite business foreign keys prevent cross-tenant service/location/provider references. Customer/time, business/time, staff/time and foreign-key indexes support private reads and mutations.

The partial `appointments_no_overlap` GiST exclusion uses existing `btree_gist`, staff identity and `tstzrange(occupied_from,occupied_until,'[)')` for **confirmed and completed** rows. Location is deliberately absent from the exclusion key: the same provider cannot overlap across locations. Buffers participate. Touching occupied boundaries are valid; different providers can work simultaneously. The constraint remains the final guarantee even when concurrent SQL bypasses business locking. Completing at `ends_at` preserves the full occupied range through `occupied_until`, including remaining cleanup. A later start at the exact occupied boundary is naturally non-overlapping; no timer or later status change is required. Cancelled and no-show rows remain historical records and immediately release occupancy.

`public.appointment_events` is append-only, unique per appointment/version, with actor, tenant, event, timestamp and previous/new safe booking state. The appointment guard rejects physical deletion and historical identity/snapshot changes. Direct client writes are revoked.

Private tables are outside the exposed API and have RLS, no client table grants and no permissive client policies:

| Table | Purpose |
|---|---|
| `private.booking_requests` | Actor/operation/key primary identity, SHA-256 canonical payload hash, appointment ID and exact successful response |
| `private.manual_booking_contacts` | Appointment/tenant composite FK; minimum trimmed caller name and phone only |
| `private.notification_outbox` | Event/version FK, recipient/audience/channel/kind, schedule, status, attempts/lease fields and unique dedupe identity |

No clinical notes, payments, medical data or arbitrary contact payloads are accepted. Private contacts are never included in search, confirmations or events.

## Shared RPC contracts

All five mutations take one strict `payload jsonb` argument and return the validated `BookingConfirmation` object after the hosted transaction commits. SQL independently validates allowed keys, types, UUIDs, bounded integer prices/versions, idempotency-key length and minute-precision ISO timestamps. UTC offsets and zero fractional seconds (including `Date.toISOString()` output) canonicalize to the same UTC request identity. Unknown keys, including caller-supplied customer IDs, reject.

| RPC / shared method | Input |
|---|---|
| `create_booking` / `createBooking` | `serviceId`, `locationId`, `startsAt`, optional/null `staffId`, `expectedPriceCents`, `idempotencyKey`, optional `source` (`web` default or `mobile`) |
| `create_manual_booking` / `createManualBooking` | Creation fields without `source`, plus `contactName`, `contactPhone`; customer account is null |
| `cancel_booking` / `cancelBooking` | `id`, `expectedVersion`, `idempotencyKey`, optional/null `reason` (max 300 characters) |
| `reschedule_booking` / `rescheduleBooking` | `id`, `expectedVersion`, `startsAt`, optional/null `staffId`, `expectedPriceCents`, `idempotencyKey` |
| `update_booking_status` / `updateBookingStatus` | `id`, `expectedVersion`, `status` (`completed` or `no_show`), `idempotencyKey` |

`get_manual_booking_contact(appointment uuid)` is a separate owner/manager-only read returning `{name,phone}`. Raw contacts remain private. All callers must have a verified, live Auth session; editable metadata grants no authority.

Confirmation fields: `id`, `businessId`, `locationId`, `serviceId`, `staffId`, `status`, `source`, `startsAt`, `endsAt`, `priceCents`, `durationMinutes`, `bufferBeforeMinutes`, `bufferAfterMinutes`, `serviceName`, `reference`, `version`, `policy`. No account IDs/contact data are returned. The shared schemas are in `packages/contracts/src/booking.ts`; methods and safe `BookingError.code` are exported by `@rantelio/api-client` for Next.js and React Native. An optional AbortSignal is supported. A timeout/abort is an uncertain outcome: retry the same key/payload; do not generate a replacement success state locally.

## Permissions

| Operation | Customer | Owner / manager | Staff | Guest / unrelated tenant |
|---|---|---|---|---|
| Create customer booking | Own session; active published business | As own customer identity | As own customer identity | No guest creation |
| Create manual booking | No | Own active, non-suspended business, including unpublished | No | No |
| Read appointments/history | Own customer identity | Own business | Own linked active provider with live membership | No |
| Read manual contact | No | Own business | No | No |
| Cancel/reschedule | Own confirmed appointment, before cutoff/start | Own confirmed appointment before start | No management privilege | No |
| Complete / no-show | No | Own business, appropriate elapsed time | No | No |

RLS and RPCs use live membership/session helpers, including wall-clock session expiry. Revocation applies immediately, including after a booking waits for a business lock. A null customer on a manual appointment never authorizes an unrelated actor. Mutation replay rechecks current actor and management/ownership rights. Active/non-suspended business checks still apply to new mutations; successful identical retries return the stored response after live actor/role checks. Staff linkage is independent of being an owner/manager.

## Transaction order and canonical availability

1. Authenticate and strictly validate payload; derive actor from `auth.uid()` and safely resolve business from the service/appointment.
2. Lock the business row first. Recheck live actor and role/ownership after the wait. Read `clock_timestamp()` after obtaining this lock, rather than transaction-start `now()`.
3. Lock the appointment where applicable. Acquire the actor/operation/key advisory admission lock. Staff rows are locked in ascending UUID order when selecting a provider.
4. Re-read authoritative inventory/configuration and evaluate the canonical interval rules. Write appointment, event, outbox and successful request in one transaction. Any failure rolls the entire statement back.

No application database function performs external network calls. Coarse business serialization is intentional for the MVP. Same-business retries wait on that lock; cross-business simultaneous reuse of the same actor/operation/key may receive `TEMPORARY_FAILURE` from nonblocking advisory admission and safely retry. This avoids a cross-business lock-order cycle. Failed requests do not reserve keys or persist partial success rows.

`private.booking_inventory` and `private.booking_interval` are shared by availability and booking. Existing `availability_working_windows` remains the only recurring-hours/DST coverage implementation. Search passes its precomputed unions to the shared interval helper. The former false-returning `availability_booking_conflict` now reads actual confirmed/completed occupied ranges. The exclusion constraint, both conflict helpers and booking/rescheduling validation use the same occupancy status set. Public search recomputes availability after a successful mutation without revealing private reservations; completion cannot make remaining cleanup available.

Creation revalidates active business/service/location/provider, service-location association, provider location and qualification, weekly opening and working hours, breaks, closures, time off, complete buffer coverage, local grid, elapsed lead/horizon and exact current service price. Any-staff creation picks the first available eligible provider in UUID order. Explicit staff never substitutes another provider. Cyprus UTC identities preserve spring gap handling, autumn folds and overnight coverage from Stage 0.6.

Missing settings snapshot defaults are lead **60 minutes**, horizon **60 elapsed days**, grid **15 minutes**, cancellation cutoff **1440 minutes**, and policy version **0**. Explicit settings, including zero lead and horizons through 365 elapsed days, remain authoritative. Manual creation uses the same timing and scheduling rules; its only publication difference is allowing authorized unpublished businesses. There is no force-booking override.

## Idempotency and snapshots

The identity is `(authenticated actor, fixed operation, idempotency key)`; keys are 8–128 characters. Hash input is deterministic normalized JSONB: UTC start identity, normalized UUIDs, explicit optional/default fields, expected price/version, source, trimmed reason or manual contact and all other semantic inputs. Keys are not global customer access tokens. Same identity and payload return the original successful response; another payload returns `IDEMPOTENCY_CONFLICT`. Authorization is checked on replay. Failed mutations leave no appointment, event, success request or outbox artifacts.

Replay returns the original response even if a later separate operation has changed that appointment. Stage 0.8 must refresh the current appointment/version before presenting a subsequent action. Request hashes and private response records are not publicly readable.

Creation snapshots price/name/duration/buffers/policy once. A later service/settings edit changes future creation terms without rewriting existing reservations. Rescheduling retains original service/location, customer/source/reference and all snapshots. Its `expectedPriceCents` compares to the original snapshot, allowing an existing customer to retain agreed terms after a service price change. Rescheduling uses stored lead/horizon/grid policy; omitted/null provider keeps the original provider, while an explicit replacement must be eligible. It excludes only its own appointment from occupied conflicts. An unavailable replacement leaves the original entirely unchanged.

## Cancellation and status transitions

Customers can cancel/reschedule only before start and when remaining time is at least the stored cutoff. Equality at the cutoff is permitted. Owner/manager management may bypass the customer cutoff but must act before start; this policy also applies to manual appointments. Cancellation records actor, wall-clock timestamp and optional bounded reason; it never deletes the row. The new status removes occupancy immediately on commit.

| From | To | Route / timing |
|---|---|---|
| confirmed | confirmed with new time/provider | Reschedule before start; customer cutoff where applicable |
| confirmed | cancelled | Cancel before start; customer cutoff where applicable |
| confirmed | completed | Owner/manager only, at or after end |
| confirmed | no_show | Owner/manager only, at or after start |
| cancelled / completed / no_show | Any new state | Forbidden |

Completion remains permitted at the service end, even while cleanup is active; it does not release that cleanup interval. A valid cancellation releases its full range immediately. A valid no-show is an authorized owner/manager declaration that the customer was absent and no service was performed, so it intentionally releases the remaining service and cleanup interval immediately. Replacement bookings still satisfy current lead/grid/schedule rules. These terminal states cannot later be changed to recover or free an occupied completed appointment.

Every mutation requires `expectedVersion`; stale writes return `VERSION_CONFLICT`. Identical-key retries return the original result without another version/event/outbox. A different key cannot resurrect or repeatedly transition a terminal appointment. Cancellation is exposed through its dedicated RPC rather than status updates.

## Operational edits and existing reservations

Current Stage 0.5 implementations, including prior corrections, are retained as private implementations behind authenticated wrappers. Under the existing business-first lock, wrappers validate all confirmed/completed appointments whose occupied interval has not ended **after the full mutation**, before returning. Completed appointments therefore retain operational protection during remaining cleanup. Service activation/qualification/location changes, staff deactivation or assignment changes, weekly schedule replacement, and closures/time off reject with `RESERVATION_CONFLICT` if they invalidate a reservation. The entire edit rolls back, including temporary schedule/assignment deletions.

Price, duration, buffer/name changes and booking settings preserve existing snapshots and occupied intervals; they affect future creations. Unpublishing preserves confirmed reservations and does not cancel/move/reprice them. An operational edit can proceed when reservations remain eligible and fully covered. Existing reservations can subsequently be managed through their authorized booking lifecycle; there is no implicit force cancellation. Publication and membership mutations retain their existing shared business lock. Location profile editing retains the fixed Cyprus timezone and active inventory; no new deactivation path is introduced.

## Transactional notification foundation

Every successful event queues one business-audience `in_app` event record and a customer-audience record when a customer account exists. A reminder is queued 24 hours before start only when that time is still future. Business audience has a null individual recipient for later authorized recipient resolution. Manual contact data is not copied into outbox payloads. Event notifications use `appointment:version:audience:event`; reminders use `appointment:version:reminder`, both unique.

Rescheduling, cancellation and terminal status changes supersede pending prior reminders, clear leases, and queue event records atomically. Rescheduling queues a new reminder where applicable. This is a transactional foundation only: there is no sender, scheduler, worker, email/SMS/push call or delivery guarantee. Stage 1.4 must resolve recipients, enforce privacy/preferences, claim leases safely, recheck status/version and provide bounded retries. Private outbox access is restricted; no delivery credentials or public worker grant is added.

## Safe errors

| Code | Meaning / caller action |
|---|---|
| UNAUTHENTICATED | Verified live session unavailable; authenticate again |
| FORBIDDEN | Actor lacks current rights, target is inaccessible, or business state blocks mutation |
| VALIDATION | Invalid contract; correct input |
| SLOT_TAKEN | Occupied conflict or requested eligibility/coverage/grid/lead/horizon no longer valid; refresh availability |
| PRICE_CHANGED | Current creation price or preserved reschedule price differs; show authoritative terms |
| VERSION_CONFLICT | Refresh current appointment/version before a new action |
| IDEMPOTENCY_CONFLICT | Same successful key used with another payload; do not silently reuse it |
| CANCELLATION_NOT_ALLOWED | Start/cutoff policy blocks cancellation/reschedule |
| INVALID_STATUS_TRANSITION | Terminal, premature or unsupported transition |
| TEMPORARY_FAILURE | Transport, malformed response or retryable database failure; outcome may be uncertain, retry identical request/key |

SQL uses bounded domain messages; the shared adapter maps unknown/internal errors to `TEMPORARY_FAILURE` without exposing SQL details or private data. Operational reservation protection uses the existing operational adapter boundary and SQL message `RESERVATION_CONFLICT`.

## Verification and reproduction

Three immutable forward migrations were applied: `20261202073908_atomic_booking_engine`, `20261202074946_booking_manual_authorization`, `20261202075253_booking_clock_and_timestamp_inputs`. Each pending DDL change passed hosted rollback rehearsal before application; the existing database was never reset. The second correction followed two reproduced failing manual/null-customer authorization assertions; the third followed a reproduced standard ISO timestamp rejection and review of transaction-stable Auth expiry. Previously applied migrations remain unchanged.

The focused final-review correction adds `20261202082852_booking_completed_occupied_range`. It rebuilds the exclusion atomically under a table lock and aligns both conflict helpers and operational reservation validation with `confirmed`/`completed` occupancy. A preflight rejects any existing overlap in that status set for explicit resolution; it never silently deletes or adjusts history. Completion timing, public RPC signatures, RLS/grants, snapshots and outbox contracts are unchanged. No wall-clock predicate is used in the index constraint.

Hosted reproduction used zero lead, a five-minute grid/service and thirty-minute cleanup, with an explicitly synthetic ending appointment anchored to actual database time. Before correction, **7 of 20** focused SQL assertions failed, and the actual parallel API completion/booking race admitted the overlapping booking. Pending DDL rehearsal then passed all **20 cleanup**, **93 existing booking** and **73 availability** assertions before application. After application, the focused hosted concurrency mode passed **21 checks**, including an observed independent SQL INSERT waiting for the protected completion transaction and then failing with `23P01`, exact-boundary acceptance, public availability before/after cancellation, rescheduling rollback and self-exclusion. Fresh database verification passed **509 SQL assertions**, **17 matching migrations**, advisors with no issues and clean actual generated-type drift. No generated type change was necessary. Evidence: `.tools/stage-0.7-cleanup-{red,concurrency-red,rehearse,existing-rehearse,availability-rehearse,preview,apply,concurrency,db-verify}.log`; details and retained stage evidence: [STATUS](STATUS.md).

Use the pinned Node/npm in README and the existing guarded development credentials/TLS CA. No credentials enter CI or repository files.
Run the hosted acceptance commands sequentially: the rollback SQL suites expect a settled synthetic baseline, while the concurrency suite creates its own committed temporary fixtures and runs its competing connections internally.

- `node scripts/availability-cloud.ts rehearse booking.test.sql`: pending DDL and SQL assertions in one hosted rollback transaction; generic validated filename support is reused.
- `npm run db:verify`: current hosted SQL suites, exact migration history, advisors and actual generated-type drift.
- `npm run test:booking:cloud`: actual parallel hosted SDK clients and independent PostgreSQL connections; only invocation-owned synthetic Auth accounts/businesses/appointments are created and cleaned.
- `node scripts/booking-cloud.ts cleanup`: focused completion/booking and independent SQL exclusion races with zero lead, a five-minute grid, five-minute service and thirty-minute cleanup; also checks public search, exact occupied boundary, cancellation release and rescheduling preservation. Reuses the existing pinned-target/ownership/cleanup harness without repeating the full stage implementation.
- `$env:RANTELIO_BOOKING_CLOUD='1'; npm test -- packages/api-client/src/booking.test.ts`: explicit hosted production-adapter create/retry/reschedule/cancel acceptance; clear the flag afterward. Normal tests never load credentials.
- Existing availability/operations/Auth/profile regressions, `npm run verify`, browser E2E and credential scans remain enabled.

The concurrency harness asserts exactly one contested-slot winner; partial and buffer-only overlaps on real concurrent requests; concurrent adjacency; same staff across two locations through raw parallel SQL exclusion; any-staff assignment; same/different-payload parallel retries; cancel/reschedule version races; occupied-target reschedule rollback; actual schedule/staff/closure/time-off races; and membership revocation, session revocation and session expiry during an observed business lock wait. It checks persisted records, event/request equality, outbox dedupe and absence of overlaps. Raw exclusion fixtures are explicitly identified and removed before normal inventory validations.

Append-only guards remain active during normal operation and tests. The administrative cleanup transaction takes table locks, temporarily disables only the named guards, deletes exact invocation-owned rows in FK order, reenables guards and commits atomically. Ownership is verified first; unknown accounts/businesses are never swept. Failed cleanup rolls back and reports retained records. Synthetic markers are trusted Auth app metadata plus reserved `@rantelio.invalid` emails, rather than editable user metadata.

Actual final counts, command results, browser Favorites deferral and device limitations are recorded in [STATUS](STATUS.md). Evidence logs are ignored local `.tools/stage-0.7-*` artifacts, not production telemetry or CI claims.

## Stage 0.8 integration requirements and limits

Use the shared methods/schemas on both clients. Search is not a reservation. Show service/provider/time/price/policy and explicit confirmation; submit only session-derived customer bookings; wait for authoritative success/reference. Preserve request keys through retries, refresh on price/slot/version conflict, and read current private appointments through RLS before later actions. Use stored snapshots for historical displays and fresh inventory for rebooking. Do not cache private appointments in shared caches or confirm offline.

Stage 0.7 does not build booking/calendar screens, deliver notifications, enable payments, deploy, configure production or claim physical-device acceptance. Per-business serialization and reservation validation scans favor MVP correctness over maximum throughput; larger tenant scale requires measured optimization. No cancellation/reschedule of already-started appointments is supported. Customer account erasure/contact retention automation and notification recipient/delivery lifecycle remain later privacy/notification work; FK-protected booking history is not silently deleted. UUID references are display identifiers, never authorization tokens.

Official references consulted: [PostgreSQL range constraints](https://www.postgresql.org/docs/17/rangetypes.html), [Supabase database functions and privileges](https://supabase.com/docs/guides/database/functions).
