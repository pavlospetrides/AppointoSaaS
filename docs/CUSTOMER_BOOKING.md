# Customer booking — Stage 0.8

Status: COMPLETE, verified2026-12-02; progress9/21. Implementation `adcd326`, founder review [PR #8](https://github.com/pavlospetrides/AppointoSaaS/pull/8). Only the CPU Clinic / rantelio development project `pdraombytacqqseueuvf` is used. No production deployment, notification delivery, online payments or Stage 0.9 calendar UI.

## Routes and journey

Next.js uses `/book/[slug]` for the published profile and responsive booking picker, `/appointments` for customer history and `/appointment/[id]` for authorized committed details. Expo keeps `/business/[slug]`, `/booking/[providerId]/{service,staff,time,review}`, the Appointments tab and `/appointment/[id]`. Live provider route identifiers are business slugs. The live picker supports the full journey at these existing entry points; synthetic preview remains explicitly selected and cannot confirm bookings.

Guests browse published profiles, active eligible location/service/provider triples, current integer EUR prices and authoritative UTC offers. Location and staff eligibility comes from the canonical `private.booking_inventory`, rather than intersecting independent public arrays. Staff without accounts are supported. Any-staff times are grouped by their actual UTC instant; a specific staff choice stays explicit. Any-staff creation sends null and displays the actual assigned provider only after commitment.

Search calls the existing `searchAvailableAppointments` adapter, one Cyprus local date at a time, following every bounded 50-result page. Dates may advance through the effective horizon without exceeding seven dates in any RPC. SQL remains responsible for lead/grid/horizon, working windows, closures, time off, buffers, occupancy and DST. Displays always use Europe/Nicosia with the UTC offset, distinguishing autumn fold instants independently of device timezone. Changing selection cancels obsolete reads and invalidates review. Loading, empty, retry and network errors never substitute synthetic availability.

Review refreshes inventory and the exact offer and shows business, actual address, service, explicit staff preference, Cyprus time, duration, current price, cancellation cutoff and payment at the venue. Availability is explicitly not a reservation. Authentication returns to refreshed review; no callback submits a booking. Only explicit confirmation invokes `createBooking`. The strict `BookingConfirmation` is required before navigating to the session-authorized appointment details. Refreshing details performs reads only.

## Public policy and protected reads

Forward migration `20261202090000_customer_booking_reads` adds `get_booking_inventory(uuid)`, `get_customer_appointments(jsonb)` and `search_reschedule_availability(uuid,integer,jsonb)`. Public inventory exposes only actual eligible triples and safe effective terms/server time. Missing settings use 60-minute lead, 60 elapsed days, 15-minute grid and 1440-minute cancellation cutoff, version0. Explicit settings remain authoritative. No private hours, absence reasons, memberships, other customers or contacts are exposed.

Customer reads independently require a verified live session and filter `customer_user_id = auth.uid()`, even for business owners/managers. Queries have capped limits/offsets and explicit upcoming/past/cancelled views. Completed and no-show states appear in history. Details are ID-scoped through the same customer-only read. A booking reference grants no access. Historical price, service name, duration, buffers and policy come from immutable snapshots; safe current business/location/provider labels remain readable after unpublication or deactivation.

Forward migration `20261202092000_customer_booking_actor_review_binding` adds optional consistency assertions to the existing mutation boundary. UI requests bind `expectedActorId` to the verified account, checked against `auth.uid()` inside SQL; it never supplies customer authority. Private list/detail and reschedule reads make the same assertion, preventing stale frontend account state from mislabeling another session's response. Reviewed policy, service name and duration are checked with price under the existing business lock. Material changes reject for fresh explicit review. Existing engine calls without these optional assertions remain compatible.

## Authentication and private state

Web keeps Supabase SSR HttpOnly/SameSite cookies, same-origin JSON POST validation and private no-store responses. `/api/customer-booking` is a thin adapter around the shared methods. Public operations permit guests; private RPCs independently enforce live ownership. No privileged credential enters the browser.

Mobile keeps the existing verified-session provider and Expo Router boundaries. Booking selections travel as public IDs/UTC/date query values through supported login/verification continuation. Return destinations are validated by `authNextPath`; encoded path redirects, external origins, backslashes, controls and unrecognized encoded booking parameters reject. Only a safe local return path is stored for authentication continuation, without credentials or tokens. Password recovery retains its separate existing boundary.

Private React records are scoped to the current account and discarded on account changes. Reads abort on navigation/filter changes; foreground/focus refreshes revalidate current records. Private results have no shared HTTP or server cache. Existing session-revocation checks remain in SQL, including post-lock verification.

A failed network refresh retains previously authorized data only for the same customer and exact list/detail query. Authentication or authorization failures clear those records, and an unauthenticated result refreshes the session boundary. Changing list filters never displays a previous query's records as the new result. Reschedule selection must belong to the current response; obsolete offer buttons disappear while another search is pending.

## Durable mutations and recovery

The shared pending-intent hook strictly validates and persists the exact canonical operation/payload/key before dispatch. Creation uses source web/mobile, UTC start, selected service/location, explicit provider or null, expected cents and displayed terms. Cancellation/rescheduling include current appointment version. Keys are unique per new explicit intent. User identity scopes storage keys and is also asserted in the authenticated boundary.

Native storage uses the existing double-buffered SecureStore adapter in a separate booking namespace; browser storage uses localStorage without private contacts, credentials or access tokens. Browser Web Locks serialize read/persist/submit/clear across tabs. Unsupported browser locking fails closed before dispatch. Exact-envelope comparison prevents completion from clearing a different pending request. Duplicate clicks and competing mounted screens cannot dispatch while pending.

Timeouts, aborts, malformed responses, connection failures and temporary failures retain the exact request. Recovery is an explicit user action using the same operation/key/payload, including after reload or supported native restart. Account switches hide the previous user's envelope; retry requires that original account. No background replay or offline success occurs. A different new intent cannot replace unresolved work. Idempotency conflicts preserve the request and direct the customer to reconcile existing appointments.

Slot conflicts refresh actual offers while preserving business/location/service/staff/date context. Price/term changes show current information and require a new explicit review. Version conflicts refresh details. Cutoff/status restrictions retain the authoritative appointment state. Raw database errors and stack traces never reach customer screens.

## Cancellation, rescheduling, rebooking and calendar

Cancellation presents a separate confirmation with the stored cutoff and uses `cancelBooking` with expected version and a durable request key. It changes displayed state only after committed success, then refreshes details/history.

Rescheduling begins with current customer details/version, shows the original and selected replacement, and uses `rescheduleBooking`. The canonical search was refactored into one private core with an optional owned appointment snapshot, preserving the existing public search wrapper. Snapshot search uses original price/duration/buffers/policy, current eligibility/working windows, and ignores only that appointment's own occupied interval. Cursors include snapshot ID/version. Failure preserves the original appointment; success reads the authoritative new time/version. There is no second scheduling algorithm.

Rebooking opens fresh public inventory with the old business/service/location/provider as preferences, never copied confirmation or historical pricing. Unavailable inventory requires a fresh valid selection.

Web and Expo web provide explicit `.ics` download from authorized details with actual UTC instants and minimal service/business/location data. Text is escaped; no customer contacts or attendees are embedded. A download is not claimed to be a calendar insertion. Native calendar insertion is not enabled by the existing stack; the screen explains the supported web export fallback and requests no calendar permissions.

## Verification

The final acceptance record is maintained in STATUS. Commands include `npm run verify`, `npm run test:e2e`, `node scripts/customer-booking-cloud.ts`, existing guarded hosted database/booking/availability/operations/business/Auth suites and credential scans. Public CI uses deterministic network fixtures, never hosted secrets. Hosted customer UI tests start only local frontend tooling against the pinned cloud backend; mocked success is not hosted evidence. Every synthetic account/business is invocation-owned and checked before cleanup.

Android/iOS JavaScript exports, native component tests and Expo-web browser tests do not establish physical-device behavior. SecureStore restart, native deep-link lifecycle and actual device UI remain at the existing physical-device pilot gate. No Android/iPhone or native simulator acceptance is claimed here.

Observed acceptance on 2026-12-02:

| Check | Result |
| --- | --- |
| Hosted SQL | 536 assertions, including27 customer-booking assertions;19 matching migrations; advisors: no issues; generated types match |
| Hosted customer journeys in Next and Expo web | 30 checks;7 appointments,9 events,9 successful requests,25 deduplicated outbox rows before exact owned cleanup |
| Hosted booking and cleanup regressions | 57 booking/concurrency checks and21 cleanup checks; zero occupied overlap |
| Existing hosted operations / profile+Storage / Auth SDK / Auth UI | 52 /54 /28 /15 passed, with invocation-owned cleanup |
| Hosted production adapters | Booking10/10; availability4/4 |
| Shared/tool tests | 96/96 |
| Native component and shared flow tests | 22/22 |
| Browser regression | 33/34; only the unchanged founder-deferred Favorites assertion fails |
| Focused final customer web regression | 4/4, including cross-tab request locking, calendar download, stale replacement rejection, retained data after network failure and cleared data after revoked authentication |
| Application | Lint, TypeScript, Next production build, Android/iOS/web exports, Expo dependency check and Doctor20/20 passed |
| Credential exposure | 178 public web/mobile artifacts passed; staged source is scanned before commit |

Browser cases use deterministic network fixtures and fixed Cyprus dates without real hosted credentials. They do not substitute for the separately executed hosted journeys. Responsive checks cover320/390/430/768/1440 widths, both languages/themes and existing WCAG checks. The actual Greek/dark public booking screenshot was inspected. The enabled Favorites test is byte-identical to main and its existing deferral is preserved.

The first operations-regression invocation lacked its frontend server, and old profile assertions still expected disabled booking entry points. The owned fixtures were cleaned, the assertions were updated to verify live canonical booking links, and the complete hosted regression wrapper passed. A server-side unpublished-profile404 regression was restored and passed the hosted profile suite. During harness development, an intercepted-request failure emitted a cookie-bearing diagnostic to an ignored local log; the diagnostic was redacted, that exact invocation's sessions/accounts were revoked/removed, and interception failures now suppress request diagnostics. No credential-bearing log is committed.

## Skills used

- `expo-data-fetching`: primary mobile integration; explicit loading/error/empty states, stale request cancellation, persistence, retry and foreground refresh.
- `expo-router`: existing route/authentication continuation and navigation boundaries.
- `supabase` and `supabase-postgres-best-practices`: safe projections, live ownership assertions, forward migrations, canonical snapshot search and hosted verification. Current [RPC](https://supabase.com/docs/reference/javascript/rpc) and [SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client) documentation were checked.
- Playwright: focused real hosted browser journeys, deterministic browser regressions, responsive/theme/language checks and screenshot inspection using the existing test stack.
- Workflow skills: using-superpowers, brainstorming, writing-plans, executing-plans, using-git-worktrees, test-driven-development, systematic-debugging, requesting-code-review, verification-before-completion and finishing-a-development-branch. The founder-supplied design and execution authorization governed routine choices. Read-only independent review findings on actor binding, cross-tab recovery and stale offers were fixed and re-reviewed without unresolved important findings.

No skill installation, new native dependency, new backend service, paid resource, deployment or automatic merge was required. React is declared as a peer of the shared hook entry point at the already installed19.3.0 version; the lockfile adds only that peer declaration.
