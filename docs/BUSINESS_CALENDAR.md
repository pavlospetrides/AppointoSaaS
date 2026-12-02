# Business calendar and operational MVP — Stage 0.9

Status: COMPLETE, verified2026-12-02 under founder authorization. Development project only: CPU Clinic / rantelio `pdraombytacqqseueuvf`. Progress10/21; Stage1.0 requires separate authorization. No production deployment, merge, payments or notification delivery.

## Routes and views

The existing protected `/dashboard/[businessId]` route shows the current Cyprus day's real summary. `/calendar` provides day, Monday-based week and seven-date agenda modes, today/previous/next/date selection, location/provider/service/status filters and explicit refresh. Mobile browsers receive the accessible agenda presentation. The existing operational services, staff, schedules, exceptions, settings and owner-profile editors remain linked. Workspace access controls remain available separately from calendar work.

Appointments are read from authoritative records, including inactive historical services/providers. Details show immutable service/price/duration/buffer/policy snapshots, reference/version, current provider/location, source, status, cancellation details and the latest50 permitted history events. Customer references are display identifiers and never authorization. Preparation/cleanup intervals are distinct from service duration. Cancelled/no-show records display their released status. Opening/working hours, gaps as breaks, scoped closures and time off are available for the selected dates. Empty cells make no availability promise.

Calendar boundaries and display use Europe/Nicosia. SQL derives each UTC boundary from a local date; seven local dates can span167/169 elapsed hours. Spring gaps, autumn folds, overnight services and cross-midnight buffers remain canonical scheduler responsibilities. The elapsed-axis grid distinguishes repeated hours; display includes explicit UTC offsets. Intersecting occupied intervals are included even when service starts outside the window. Queries return each appointment once; rendering splits an overnight interval across its applicable days.

## Metrics

Counts and value include service **starts** within the displayed local dates and the selected role/location/staff/service/status scope. Totals include all statuses; separate confirmed/completed/cancelled/no-show counts and future-start confirmed count are returned. Booked service value sums integer EUR cents for confirmed and completed appointments. It is not collected revenue; neither confirmation nor completion records payment. Metrics cover the complete bounded query window, independently of the visible page.

## Protected contracts

All new public RPCs have explicit authenticated grants, fixed empty search paths and independently checked live actor/membership authorization. Private tables/helpers have no client grants. Direct appointment writes, customer ownership RPCs, RLS and occupied-range exclusions are unchanged.

| RPC | Scope and bounds |
| --- | --- |
| `get_business_calendar(filters)` | Required business, expected actor, local inclusive dates; at most7 dates; optional location/staff/service/status/appointment ID; limit1–100, offset0–10000; stable startsAt/ID ordering and nextOffset |
| `get_business_appointment(business,appointment,expected_actor)` | One currently authorized appointment and latest50 event kind/version/timestamp records; no event actor identities, raw request or outbox payloads |
| `get_business_customers(filters)` | Owner/manager only; literal name/recorded-phone substring search up to100 characters; limit1–50, offset0–10000; stable ID ordering |
| `get_management_inventory(business,expected_actor)` | Active eligible published or unpublished management inventory, current policy and server time |
| `search_management_availability(...)` | Owner/manager only; existing seven-date/50-offer cursor contract; optional appointment/version selects canonical historical-snapshot scheduling |
| `prepare_management_intent(input)` | Store one immutable actor-wide pending operation with a client opaque intentId; strict allowed fields, bounded16KiB body and expected fence |
| `run_management_intent(business,intent,expected_actor)` | Assert selected tenant and live operation authority; execute exact saved intent or replay committed result |
| `inspect_management_recovery(business,expected_actor)` | Current actor's permitted receipt metadata and current account fence; optional expected_intent/expected_token target a durable marker; missing preparation stays unresolved until retired; another workspace exposes only an actor-owned opaque recovery ID |
| `acknowledge_management_intent(...)` | Explicit exact-ID acknowledgment only after recorded/retired outcome; removes pending contacts and retains minimal target IDs for authorized exact replay |

`packages/contracts/src/business-calendar.ts` strictly validates requests/responses. `@rantelio/api-client` exposes typed calendar/detail/customer/management availability/recovery reads and the validated management dispatcher. Next `/api/business-calendar` stays a thin same-origin JSON adapter with streamed16KiB body cap, HttpOnly-session Supabase client, safe domain errors and private no-store responses. No privileged client credential or separate backend is added.

## Permissions and private contacts

| Actor | Calendar | Management | Contacts/directory |
| --- | --- | --- | --- |
| Owner | Own business | Manual booking, before-start cancel/reschedule, timed complete/no-show, exceptions | Necessary own-tenant contacts |
| Manager | Own business | Same operational actions; no new membership, ownership or billing privileges | Necessary own-tenant contacts |
| Staff | Appointments assigned to own currently active linked provider; permitted operational context | No management mutation | Registered display name on assigned records; no manual name/phone or full directory |
| Guest/customer/unrelated business | No business-calendar access | None | None |

The directory returns only `id`, `name`, `phone`, `manual`, `lastAppointment`, and appointment count. Registered entries group only actual tenant appointments by the existing profile ID and return display name; registered phone is null because the approved profile model supplies none. Manual entries are per booking and use the existing private contact table. No Auth-table email lookup, cross-tenant account discovery, medical notes, export or marketing is introduced. Search uses literal substring matching rather than caller-controlled wildcard patterns.

Customer-only receipts remain customer-only even for owner/manager accounts. Management recovery cannot disclose another customer's appointment through customer screens. Current actor and selected workspace are asserted independently of display references. Cached calendar/detail scope includes verified account, membership role, tenant, dates, filters and page. Known account or permission changes hide prior private projections before refetch.

## Manual booking and lifecycle

Owners/managers select location, service, a provider or any staff, a date and an actual eligible slot. They enter only a name and phone, review service/time/price/policy/payment-at-venue terms, and explicitly confirm. The saved server intent calls the existing atomic `create_manual_booking` engine, without creating an Auth account. Draft-business inventory is available only through the authenticated management projection. Public inventory still requires publication. Specific and any-provider requests retain canonical lead/horizon/grid/qualification/hours/closure/buffer/occupied-range checks. The receipt gives the committed reference and assigned provider.

Cancellation presents explicit confirmation and optional bounded reason, then uses current version/idempotency through `cancel_booking`. Management may bypass customer cutoff but must remain before start and cannot cancel a terminal record. Rescheduling presents original and proposed appointments and uses `reschedule_booking`; historical service/location/price/duration/buffers/policy remain unchanged, another eligible provider can be selected, and only the original appointment's own occupancy is excluded. Failed replacement preserves all original state/version.

Complete/no-show actions require explicit confirmation and use `update_booking_status`. Completion is allowed only at/after service end and retains cleanup until occupied_until. No-show is allowed only at/after start, explicitly explains immediate occupancy release, and cannot be undone. Time passing never automatically changes status. No payment/refund or physical deletion exists.

Block Time reuses the existing exception editor and `save_operational_exception`, within the same durable intent wrapper. Closures, time off, holidays and temporary blocks use actual exceptions, never fake appointments. Cyprus local inputs reject gaps/folds unless a valid explicit offset disambiguates. Protected reservation conflicts reject atomically; businesses must resolve the appointment explicitly before retrying. Existing weekly configuration editors remain available.

## Recovery, concurrency and refresh

Recovery remains **account-wide**, matching Stage0.8. All five booking operations now participate in the existing actor admission fence. Successful exact legacy requests still replay before retirement checks; newly supplied fence/review fields join the canonical request hash without rewriting prior receipts. Business-first locking and nonblocking actor admission avoid reversed business/actor lock dependencies with reconciliation.

Management payloads, especially manual contacts, live in a private authenticated server-side record. Browser localStorage/sessionStorage receives no management payload, phone or name. A versioned localStorage marker contains only an opaque preparation UUID, actor/business IDs and the admission fence; it is persisted under the account lock before uploading contacts. The client UUID binds the server record, and a private hash preserves exact preparation replay after contact erasure. One unacknowledged management intent per actor prevents competing tabs from replacing unresolved work. Web Locks use the same account lock name as the existing customer flow. Reload inspects the server, never guesses failure or generates a replacement key. No offline commit or optimistic success is shown.

Inspection, exact retry, explicit account-wide settlement and explicit acknowledgment are separate actions. Settlement explains its effect on older uncommitted changes across every device/workspace; committed appointments are preserved. Queued actions compare the displayed recovery record with the newly inspected record before touching it. A changed record requires a new explicit action. Failed/lost settlement or acknowledgment responses remain safely retryable. After lost original membership, another currently authorized workspace can clear only the actor-owned opaque recorded/retired intent, without receiving its old payload/result; unresolved requests cannot be silently cleared. Minimal target IDs survive contact erasure to reauthorize idempotent acknowledgment/replay.

Missing targeted preparation is unresolved even when a global inspection would be empty: it may still be waiting for the business lock. Only recorded outcomes or authenticated fence rotation permit explicit clearing. A delayed pre-admission save cannot arrive after authorized retirement. Corrupted browser metadata remains opaque and blocks new intents until explicit authenticated account-wide settlement and exact-byte acknowledgment; storage unavailability fails closed before dispatch. Conflicting keys or malformed pending operations are inspectable/retirable through authenticated recovery. Existing customer browser/SecureStore corruption handling remains enabled and unchanged. Raw payloads, contacts and credentials are excluded from diagnostic output and URLs.

Successful mutations refresh calendar, details, context and metrics. Route/query navigation and focus/visibility changes refetch; explicit refresh is available. Obsolete reads and pagination abort and use complete query identities. Temporary failure may retain only the same verified query's data, visibly stale; unauthorized responses clear private data. No realtime subscription is introduced or required for conflict correctness.

## Sharing and performance

Published active businesses receive the configured canonical public-origin/actual-slug link, copy/share actions and a downloadable QR. Local URLs are identified as development; missing production origin fails closed. QR generation runs locally through pinned `qrcode1.5.4`, with pinned types1.5.6; no external QR service receives data. Sharing a URL does not imply third-party platform integration.

Four forward migrations: `20261202170059_business_calendar`, `20261202170339_management_recovery`, `20261202171916_calendar_projection_batching`, `20261202183723_management_prepare_recovery`. None of the previously applied migrations was edited. Calendar label/contact joins are batched with the capped page. CHECK-constrained duration/buffer maxima safely bound start candidates for the existing business/time index while retaining exact occupied-intersection predicates; no speculative index was added.

`node scripts/calendar-plan.ts` creates100 providers and10,000 appointments in a guarded rollback-only hosted transaction. Initial measured core query1.033ms; complete protected read34.224/12.464/12.281ms. Plan evidence is in ignored `.tools/stage09-calendar-plan.json`. This synthetic measurement does not establish production-scale capacity.

## Acceptance and milestone reproduction

Actual hosted `node scripts/customer-booking-cloud.ts --business-calendar --reuse-build` passed95 checks using production Next and Expo web. Persisted invocation evidence:15 appointments,20 events,20 successful request rows,48 deduplicated outbox rows; the harness then removed only its verified owned fixtures. Coverage includes customer web/Expo bookings visible to management, published/draft manual bookings, specific/any staff, protected contacts, manager/staff scope, two tenants, account/workspace switching, filters/pagination/metrics, snapshot replacement, cancellation/customer synchronization, status timing, cleanup/adjacency, real block conflict, revoked sessions/memberships, dropped committed responses, exact retries, cross-tab acknowledgment races, delayed preparation retirement and corrupted-marker resolution. QR decoding matched the exact published link. Responsive checks cover390/768/1440px; English light and Greek dark accessibility checks reported zero violations.

The focused customer recovery suite passed22 checks after all four migrations:6 appointments,6 events,6 successful requests and18 deduplicated outbox records before exact cleanup. Booking/concurrency passed56 checks with zero overlaps; completed-cleanup passed21. Existing operations52, profile/API/Storage54, Auth SDK28 and Auth web/Expo15 checks passed. Live booking/availability adapter tests passed14/14.

Final database verification passed627 SQL assertions, all24 matching migration versions, actual generated-type drift and advisors with no issues. Full root verify passed: ESLint, TypeScript,122 shared/tool tests,28 native tests, Next production build, Android/iOS/web exports, dependency compatibility and Expo Doctor20/20. The compatibility gate required exact SDK58 patch alignment: expo58.1.1, expo-router58.0.34 and @expo/metro-runtime58.0.18. No SDK major upgrade. Test servers clear Metro caches and disable watching; login helpers wait for hydrated fields.

Evidence logs are ignored local artifacts: `.tools/stage09-{hosted-final-full,customer-recovery-final,regressions,live-adapters-final,db-final,verify-final}.log`; SQL plan and synthetic screenshots are also under `.tools`. Full browser suite:36 passed/37, only the enabled, byte-unchanged founder-deferred Favorites test fails. The separate search-price hydration wait preserves every assertion. Credential scans passed183 public artifacts and staged source. Browser evidence: `.tools/stage09-e2e-final.log`.

Use the pinned Node24.22.3/npm11.19.1 in README and the existing ignored development configuration. The harness asserts the designated endpoint and synthetic-only state before creating anything. Run:

```powershell
node scripts/db-cloud.ts verify
node scripts/customer-booking-cloud.ts --business-calendar
node scripts/calendar-plan.ts
npm run verify
npm run test:e2e
node scripts/check-auth-exposure.ts --staged
```

The full hosted command configures fictional inventory using owner RPCs, exercises public-web and Expo-web customer booking, private draft manual booking, owner publication request and the existing controlled development moderation helper, owner calendar visibility, phone booking and blocked public slots, management reschedule/cancel and customer synchronization, timed completion/cleanup, no-show release and two-tenant denial. It checks actual persisted appointments/events/requests/outbox before deleting only its verified invocation-owned fixtures. `--calendar-only` retains the initial actual web/Expo booking steps while skipping unrelated repeated customer cases; `--reuse-build` requires an already matching hosted-configured build. No mocked mutation success counts as hosted evidence.

Manual reproduction follows the same sequence: configure fictional profile/location/service/provider/week; request publication and approve through the existing development moderation workflow; open actual public link and explicitly book; verify owner calendar; add phone booking and verify customer slot exclusion; explicitly reschedule/cancel and refresh both customer clients; complete the eligible timed synthetic fixture and verify cleanup rejection/adjacency; attempt unrelated-tenant reads. All fixture data is synthetic development data, not a production deployment.

Verified Stage0.9 acceptance is complete; delivery is [PR #9](https://github.com/pavlospetrides/AppointoSaaS/pull/9) for founder review. Independent SQL and client recovery re-review found no remaining important issue. Physical Android/iPhone acceptance remains at the existing device pilot gate; Expo-web/component tests and exports do not establish device acceptance. The founder-deferred Favorites assertion remains enabled and unchanged. Stage1.0, stores, deployment and production infrastructure remain out of scope.

Dependency audit reports20 moderate findings through existing tooling glob/minimatch versions, zero high/critical. The directly affected versions are unchanged from the prior lockfile. Breaking automated Expo/Jest downgrades were not applied; compatible upstream fixes remain dependency-maintenance work. Web Locks and available browser storage are required for safe management dispatch; unsupported environments fail closed and explain recovery rather than claiming success.

Skills: vercel-react-best-practices for dashboard/data/rendering; Supabase and Postgres best practices for projections/locks/recovery/query plans; Playwright for real browser acceptance; using-superpowers, brainstorming, writing-plans, executing-plans, using-git-worktrees, TDD, systematic-debugging, requesting-code-review and verification workflow guidance for implementation/review. The supplied founder design and execution authorization govern routine choices. Official references checked: [Supabase functions and privileges](https://supabase.com/docs/guides/database/functions), [Supabase changelog](https://supabase.com/changelog), [local QR library](https://github.com/soldair/node-qrcode), and installed Next16.4.6 route-handler docs.
