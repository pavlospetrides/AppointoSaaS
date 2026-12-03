# Authoritative availability (Stage 0.6)

Stage0.9 adds authenticated owner/manager availability for eligible unpublished inventory and management rescheduling. `search_management_availability` uses the same canonical private search core, with a server-derived tenant scope and original appointment snapshots when supplied; public search and customer-owned snapshot wrappers retain their independent authorization/publication/cutoff boundaries. Cursor fingerprints include management scope. See [BUSINESS_CALENDAR](BUSINESS_CALENDAR.md).

`public.search_available_appointments(filters jsonb)` reads actual published inventory on the pinned Rantelio development project. `searchAvailableAppointments` in `@rantelio/api-client` is the shared normal-search adapter; future AI search must reuse this RPC. Stage 0.7 integrates confirmed/completed occupied intervals through canonical helpers; see [BOOKING](BOOKING.md). [Stage 0.8](CUSTOMER_BOOKING.md) adds live customer pickers without generating slots locally. The public wrapper and owned snapshot reschedule search share one private core, preserving the original validation, pagination, DST and interval behavior.

## Request and public response

`availabilityQuerySchema` defines a strict request:

| Field | Contract |
|---|---|
| `dateFrom`, `dateTo` | Required local calendar dates, inclusive, at most seven days |
| `timeFrom`, `timeTo` | Local start-time filter, inclusive/exclusive; default 00:00/24:00 |
| `businessId`, `locationId`, `serviceId`, `staffId`, `categoryId` | Optional UUID or null; exact associations, never widened |
| `city`, `district` | Optional trimmed exact case-insensitive match |
| `maxPriceCents` | Optional integer 0-100,000,000; applies to each returned service |
| `sort` | `earliest` (default) or `price`, then UTC start and public entity IDs |
| `limit` | Integer 1-50, default 20 |
| `cursor` | Optional opaque navigation token, max 2048 characters |

SQL independently validates inputs, including unknown fields, real dates, types and bounds. Invalid input raises SQLSTATE 22023 / VALIDATION. The adapter rejects invalid requests before network access and maps transport/invalid-response failures to AVAILABILITY_UNAVAILABLE without exposing SQL details or substituting fixtures. It accepts an AbortSignal. No privileged client configuration is required.

The result is `{ offers, nextCursor }`. Each strict public offer has business ID/slug/name, location ID/city/district, service ID/name, provider ID/public name, UTC startsAt/endsAt, localStart, Europe/Nicosia timezone, explicit UTC offset minutes, integer priceCents and elapsed durationMinutes. It contains no account/customer IDs, private contact data, raw schedules, exception reasons, occupied ranges or other bookings. Ratings are omitted because no real review aggregate exists yet.

Any-staff search returns each qualified provider explicitly, ordered deterministically. Each provider remains independently selectable. The normal adapter returns the exact validated SQL DTO; consumers must not reconstruct offers from catalogue data. Availability is a read at one statement snapshot and does not reserve anything. Re-fetch after configuration changes; future booking must revalidate inside its own transaction. Do not put these responses in shared caches.

## Scheduling and boundaries

The public RPC takes no clock/actor argument and derives current time with statement_timestamp(). The latest permitted search date is the Europe/Nicosia calendar date containing server time + 365 elapsed days, matching the maximum supported business horizon. Each request still spans at most seven inclusive local dates and returns at most 50 offers; searching farther ahead does not expand all intervening days. Each business independently permits starts from server time + effective lead through server time + effective horizon (inclusive). Horizons use days * 1440 elapsed minutes, independent of session timezone and DST. Dates within the global ceiling but beyond a business's horizon are valid searches with no offers for that business; dates beyond the global ceiling reject with VALIDATION. Past-only dates return empty results.

An eligible business without a booking_settings row uses the canonical defaults: 60-minute lead, 60-day horizon and 15-minute grid. Search applies these defaults without creating or changing any row. Explicit settings, including zero lead and longer horizons up to 365 days, remain authoritative. Missing required qualification/location assignments still fail closed.

Business, location, service and provider must all be active, with a published business. Category filtering uses the selected service's category. Candidate starts use the business's midnight-anchored local slot grid. Europe/Nicosia local-to-UTC round trips enumerate offsets +02:00 and +03:00: spring-gap starts are omitted; autumn-fold starts appear as distinct UTC instants with their explicit offsets. Durations and buffers are elapsed minutes.

Private helpers union UTC minute ranges for recurring location and provider hours. The full half-open occupied interval `[start - preparation, start + duration + cleanup)` must fit both continuous unions. Adjacent intervals and normalized overnight pieces merge; breaks stay unavailable. Dated closures and provider absences reject any occupied overlap, permit exact adjacency and never expose their reason. The expansion includes the neighboring local day on each side so buffers and cross-midnight service ends are checked fully. Weekly rows are fetched once per assignment before expanding intervals.

Stage 0.7 replaces the former false-returning `private.availability_booking_conflict` hook with actual confirmed/completed occupied-range reads. Search and booking share `private.booking_inventory`, `private.booking_interval` and the existing working-window implementation. Successful booking immediately removes overlapping staff offers; cancellation and an authorized no-show release them on commit. Completion at the service end retains cleanup through `occupied_until`, and the exact occupied boundary remains available. Search still does not reserve anything: mutation RPCs revalidate after the business lock and the GiST exclusion remains the final concurrent guarantee. Rescheduling excludes only its own appointment. Public DTOs and private-data boundaries are unchanged.

## Pagination and privileges

The opaque Base64 cursor contains a normalized-filter fingerprint and six-component last key. Price sorting compares padded integer cents, then UTC time; earliest sorting compares UTC time first. Both use business/location/service/provider IDs as tie breakers. The next page uses a strict greater-than tuple and reads one extra row to establish whether more exist. Limit changes are allowed; filter changes and malformed/missing key structures reject. Tokens are navigation values, not signed authorization or frozen snapshots; inventory changes can remove/add offers between calls. Every page recomputes eligibility and server time.

Like the existing catalogue boundary, the public read-only wrapper uses SECURITY DEFINER because raw schedules and private absences are inaccessible to guests. All functions use an empty search_path and qualified relations. Only the public wrapper grants execution to anon/authenticated. Private helpers, including the clock-taking core, have no client schema/execute grants. No table privileges/RLS policies are widened. Existing Stage 0.5 permission correction remains unchanged.

## Reproduction and operations

Use the pinned Node/npm in README. Existing development credential guards and TLS verification apply; only CPU Clinic / rantelio `pdraombytacqqseueuvf` is supported. Never reset, change targets or introduce privileged credentials into public CI.

- `node scripts/availability-cloud.ts rehearse`: apply only pending migration DDL in a hosted transaction and run the availability fixtures, then roll back; append `availability_policy.test.sql` to rehearse only the focused settings/horizon regressions; never writes migration history.
- `npm run db:preview`, `npm run db:apply`: guarded reviewed forward migrations only, with founder authorization.
- `npm run db:types`, `npm run db:verify`: actual hosted types, rollback SQL assertions, history/advisors/drift.
- `node scripts/availability-cloud.ts test`: focused rollback-only availability assertions. Add `availability_policy.test.sql` for missing/explicit settings, 60/90/120/365-day horizons, elapsed DST boundaries and distant-window/page caps.
- `node scripts/availability-cloud.ts plan`: create 100 transaction-local providers and 700 weekly intervals, run EXPLAIN (ANALYZE, BUFFERS) on the actual core query extracted from its applied function definition, then roll back. Constants supply the documented seven-day fixture, 50-result page and no cursor; no alternate scheduler is benchmarked.
- Set `RANTELIO_AVAILABILITY_CLOUD=1`, run `npm test -- packages/api-client/src/availability.test.ts`, then remove the variable: actual publishable-key Data API through the shared adapter, exact SQL response comparison, pagination/budget/private-table checks. Ordinary test/PR runs do not read credentials or register this hosted test.

All SQL fixtures use existing explicitly synthetic seed identities, are transaction-local and roll back. The SDK test is read-only. Plan results and verification evidence are recorded in STATUS; production-scale performance and concurrent reservation correctness belong to later gates. Keep forward migrations immutable after application.

References: [Supabase functions and execution privileges](https://supabase.com/docs/guides/database/functions), [Postgres 17 date/time behavior](https://www.postgresql.org/docs/17/functions-datetime.html), [Postgres EXPLAIN](https://www.postgresql.org/docs/17/using-explain.html).
## Stage 1.0 discovery integration

Marketplace matching and per-business grouping execute inside the same scoped private availability implementation before cursor pagination. Legacy public/customer/management wrappers, scheduling rules and slot identities remain unchanged. Exact selected-service prices, date/time bounds and optional legitimate-coordinate sorting are documented in [MARKETPLACE](MARKETPLACE.md).
