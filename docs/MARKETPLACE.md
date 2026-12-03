# Marketplace discovery — Stage 1.0

Implemented on `feat/stage-1.0-marketplace`, based on `9352bd8208477cdd4f624f04581be6b2d1ada49e`. GitHub confirmed PR #9 merged, including `77b9df6` and `5fbe7aa`. Only CPU Clinic / rantelio development project `pdraombytacqqseueuvf` was used. No production, Docker, reset, deployment, automatic merge or Stage 1.1 work.

## Public contracts

- `search_marketplace(filters jsonb)` returns `{results, nextCursor, state}`. Each result contains an authorized public business, the exact matching service `{id,name,priceCents,durationMinutes}`, branch `{id,address,city,district}`, nullable authoritative offer, and nullable integer `distanceMeters`. An offer retains the original service/location/staff IDs, UTC start/end, Cyprus local start/offset, price and duration.
- `list_marketplace_categories()` returns categories having actual eligible published service inventory. Owner configuration still uses the original complete category list.
- `get_marketplace_profile(business_slug text)` returns only active public branches, weekly opening intervals and effective booking policy; inaccessible profiles return null. Existing `get_public_business` still supplies description, approved media, public contacts, services and eligible staff.
- Expo calls the same RPCs through shared strict adapters. Next uses `/api/marketplace` and the category-only catalogue adapter, with `Cache-Control: no-store` and forwarded cancellation. Both request and result contracts are validated. Private helpers have no public execution grants; only the narrow public RPCs grant execution to `anon` and `authenticated`.

## Matching and constraints

Normalization runs authoritatively in SQL: lowercase, Unicode NFD, remove combining accents, transliterate the Greek alphabet, reduce punctuation/whitespace, then apply a fixed token dictionary. Greek, English and common Greeklish aliases cover the main Cyprus cities, haircut/barber/hair, nails/manicure, massage, fitness, learning, pets and English lessons. Examples: `Κούρεμα`, `kourema`, `haircut`; `Λεμεσός`, `Lemeso`, `Limassol`; `Άσκηση`, `askisi`, `fitness`. This is a documented deterministic dictionary, not fuzzy semantic search or an exhaustive Greeklish transliterator. No LLM, external search service, ratings or review system.

All search tokens must occur in the normalized business/service/category/city/district document. Separate service, category, city and district constraints are ANDed against the same eligible service/branch. Category matching uses the selected service's category. Budget uses integer EUR cents on that service; another cheaper service cannot admit an expensive selected service. Only active published businesses with canonical eligible service/location/staff combinations are returned.

Dates must be supplied as a pair, inclusive and at most seven days. The local start-time window is inclusive at `timeFrom`, exclusive at `timeTo`, in `Europe/Nicosia`; default `00:00`–`24:00`. Date/time constraints, available-only and earliest sorting require actual offers. Without explicit dates, these searches cover the next seven Cyprus dates; this is explained beside the controls. Invalid inputs block application and never launch a broader query. Invalid saved filters remain blocked until explicit correction/clear.

Location permission is not requested. Manual city/district discovery works without permission. Optional manually supplied origin latitude/longitude must be paired and within geographic bounds. Distance sorting requires that origin and stored branch coordinates; unknown branch coordinates are excluded only for this explicitly selected sort. Distances are rounded great-circle metres (Earth radius 6,371,000m), not road routes, travel times or inferred coordinates. Coordinates are never invented. No background tracking.

## Sorting, grouping and pagination

Relevance ranks normalized exact business name, exact service name, then other token matches. Catalogue ties use normalized business name and stable IDs; availability ties use authoritative start and stable business/location/service/staff IDs. Price sorts the exact matching service cents; earliest sorts actual starts; distance sorts the matched branch's computed distance. The best matching candidate is selected per business **before** cursor filtering and the page limit. Many slots from one business cannot crowd out another provider, and grouping never combines one service's price with another service's slot.

Pages contain at most 24 businesses. Opaque keyset cursors bind the complete normalized request contract, including price, service/location text, dates, time window, origin and sort. Changing filters resets pagination; next/previous navigation preserves the applied query. A live inventory change can change later pages: this is a fresh read, not a reservation or frozen inventory snapshot. Full business projections are constructed only for the bounded visible catalogue page. There is no client catalogue download or request per business.

`state` distinguishes `results`, `no_businesses` (no eligible matching inventory) and `no_slots` (matching inventory but no appointments). Network/schema failures are separate retry states. The abortable shared request hook hides prior-query data immediately and ignores obsolete completion/error callbacks, even when cancellation is ignored by a transport. Explicit Search submits the complete draft; text input does not issue per-keystroke requests.

## Availability, booking and profiles

Discovery extends the existing **single** `private.search_scoped_booking_availability` implementation with private matching and grouping. Existing public/customer/management wrappers retain their contracts. It does not generate client slots or introduce another scheduling algorithm. The canonical engine retains lead time, horizons, service duration, preparation/cleanup buffers, opening/staff hours, closures, absences, occupied intervals, seven-day bounds, Cyprus midnight and both DST folds. Existing transactional booking, account recovery and exclusion guarantees remain authoritative.

Selecting an offer passes its exact location/service/staff/start/date to Stage 0.8. Catalogue-only selections pass the matching location/service and ask for fresh availability. The discovery query travels separately through the profile/booking return link and authentication continuation. No result click reserves or confirms an appointment; fresh review and explicit authoritative confirmation remain mandatory.

Live Home uses public discovery, eligible categories, manual location, actual available-today offers and an actor-scoped upcoming appointment shortcut. Today preserves every applied service/category/location/budget/time/origin constraint; it is hidden when explicit dates exclude today. Explicit synthetic previews and existing synthetic booking regressions remain available. No persistent favorites were added.

Profiles display existing authorized descriptions, approved media, active services/cents/durations, eligible staff, public contacts, branches, weekly hours and effective cancellation/booking policy. Next availability is shown only after a successful authoritative read within seven days; failure never produces a claimed slot. Sharing reuses the configured canonical booking URL helper and platform sharing/clipboard APIs. The canonical shared URL excludes search/origin/customer context. Missing configuration produces no invented public URL. Published state does not invent verification badges or reviews.

## Privacy and migrations

Public discovery returns no customers, appointment records, private settings, absence/closure reasons or private staff schedules. Upcoming appointments use the existing protected expected-actor read and component-local actor-bound state; they never enter public discovery responses or a shared discovery cache. No new table, RLS policy, Auth configuration or dependency was introduced.

Forward development migrations, preserving all previously applied files:

1. `20261203120000_marketplace_discovery`: strict public contracts, normalization, eligible matching, shared-engine grouping and public profile details.
2. `20261203132000_marketplace_projection_batching`: defer full profile projection until the visible page; eligible service categories.
3. `20261203141000_marketplace_distance`: paired origin validation, coordinate-only distance ordering, private canonical engine integration and stricter catalogue cursor validation.
4. `20261203143000_marketplace_aliases`: deterministic cross-language category aliases.

## Measured acceptance — 2026-12-03

- Final invocation-owned hosted SDK/SQL acceptance: **28 checks**, two unrelated published businesses, four services with different prices, qualified staff and weekly hours. Covers Greek/English/Greeklish, combined filters, exact budgets, actual starts, grouped price/distance pagination, cursor binding, suspended/inactive/unpublished discovery and direct-profile hiding, public categories/profile policy, missing-coordinate exclusion and manual fallback. Invocation `343d597dd3ed` cleaned its exact businesses/Auth fixture and reverified the synthetic baseline.
- `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` on those hosted synthetic fixtures: relevance **223.996ms**, price **96.138ms**, earliest **86.625ms**. These include the protected function call. The first call is colder; this small development fixture is not production capacity or a scale claim. No speculative search index was added. Raw plans are in ignored `.tools/stage10-plans.json`.
- Final `node scripts/db-cloud.ts verify`: **646 SQL assertions**, **28 matching migrations**, generated-type drift check passed, advisors **No issues found**. Includes availability/DST, occupied-buffer booking, recovery, management and public security regressions. All SQL fixtures rolled back.
- Actual hosted `node scripts/booking-cloud.ts`: **56 checks**, 15 appointments, 18 events/requests, 51 deduplicated outbox rows, **zero overlaps**, followed by owned cleanup. This ran after the initial discovery extension; final SQL regression after all four migrations reverified the protected boundaries.
- Final `npm run verify`: exit **0**, lint/all-workspace TypeScript, **140 shared/tool tests**, **28 native tests**, Next production build, Android/iOS/web exports, Expo dependency compatibility and **Doctor20/20**. An earlier invocation stopped on the native prop-sync effect lint rule; the screen now remounts on external saved-query identity without that cascading effect.
- Final complete browser suite: **53/54 passed**, only the byte-unchanged founder-deferred Favorites reload test fails. All16 new cases pass; explicit denied geolocation/manual combined filters passed a strengthened focused **2/2** afterward. Public credential exposure scan: **183 artifacts**. Focused runs verified both platforms' combined filters, denied/manual location, errors, stale completions, pagination, exact direct booking and explicit review, Home, coordinate validation, invalid saved filters and query restoration. Browser fixtures are transport mocks and are not represented as hosted database evidence.

Evidence logs are ignored `.tools/stage10-{hosted-accepted,db-accepted,booking,verify-final-accepted,e2e-accepted}.log` and focused diagnostics. Physical Android/iPhone acceptance remains at the pilot gate. No production deployment, review/favorite persistence, AI search, notification delivery or payment implementation.

Skills: Expo data fetching (primary request lifecycle); Expo native UI (existing native controls); Supabase/Postgres best practices (RPC/grants, grouping, plans); required planning, TDD, debugging, review, verification and branch-finishing workflow guidance. Official documentation consulted: [Supabase functions](https://supabase.com/docs/guides/database/functions), [changelog](https://supabase.com/changelog.md), installed Next route-handler documentation.
