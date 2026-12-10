# Stage 1.7 performance evidence

## Production web and Expo web lab baseline — 2026-12-10

`node scripts/qa-web-performance.ts .tools/stage17-web-performance-baseline.json` completed 54 navigation samples over six actual production routes, two discovery-to-profile navigations, two offline recovery scenarios and two throttled loads. The initial attempt is retained in `stage17-web-performance.log`: its mobile-only profile route was incorrectly used against Next. The corrected harness checks each route returns HTTP200; Next's combined profile/booking page is `/book/forma`, while Expo has separate `/business/forma` and booking-service routes. No application route was changed to satisfy the harness.

The synthetic baseline report is committed at [web performance baseline](evaluations/2026-12-10-web-performance-baseline.json); raw legacy timing labels are interpreted as specified below.

The environment is local Chromium on Windows, Node24.22.3, a production Next server on loopback3100 and the actual Expo static production export on loopback8181. The synthetic inventory is the existing four clearly labelled providers; no hosted inventory, real account or AI response supplies these pages. External browser requests are blocked. The static export server is deliberately simple and **uncompressed**; its transfer costs do not predict CDN/compressed production hosting. Concurrent unrelated local verification can affect these small lab timings. No CPU throttle, production infrastructure or physical device is involved.

Each platform uses one fresh browser context. **Only its first route begins with an empty browser cache**; later routes may reuse shared assets. For every route, the first observed navigation is separate from eight subsequent navigations. Readiness includes `networkidle` settling plus the expected visible control; it is not a pure render/hydration timing. In the baseline raw JSON, legacy `coldBrowser`/`coldReadyMs` names mean this first observed sample, not a proven cold start for every route. The final harness labels them `firstSample`/`firstReadyMs` and explicitly records whether the context cache is empty; measurement behavior is unchanged.

| Route | Warm n | Mean ms | Median ms | p95 ms | Maximum ms |
|---|---:|---:|---:|---:|---:|
| Next home | 8 | 730.3 | 739.1 | 787.2 | 787.2 |
| Next discovery | 8 | 705.7 | 706.1 | 719.1 | 719.1 |
| Next profile/booking | 8 | 670.1 | 666.7 | 682.4 | 682.4 |
| Expo static discovery | 8 | 649.7 | 639.7 | 677.9 | 677.9 |
| Expo static profile | 8 | 650.5 | 653.1 | 669.4 | 669.4 |
| Expo static service selection | 8 | 636.1 | 637.9 | 655.0 | 655.0 |

The fresh-context first requests were Next home1609ms/LCP680ms and Expo discovery1469ms/LCP972ms. Lab CLS was0 on these samples; no duplicate ResourceTiming URL entries were observed on any first sample. Supported paint/layout-shift/long-task entries and per-navigation request/transfer counts are saved in the raw report. The initial Next/Expo JS heap snapshots were approximately9.5/17.4MiB; Chromium's exposed JS heap is neither total process memory nor native OS memory. No field Core Web Vitals, representative INP distribution or actual native rerender/memory profile is claimed.

All-route JS/CSS artifacts total1,282,057 bytes Next (394,961 gzip bytes) and2,569,624 bytes Expo web (627,326 gzip bytes); these are aggregate build inventories, not single-page transfer sizes. The two largest Expo framework/entry files are1,325,261 and1,133,834 bytes. Under150ms network latency and200,000/100,000 bytes/sec download/upload, with the browser cache disabled, discovery readiness measured3721ms Next and15767ms Expo. The latter is a material limited-bandwidth cost of the uncompressed Expo web export; it is documented without claiming a speculative platform/library rewrite as a measured fix. No private caching policy, CSP, session guard or query cache was changed.

Baseline native JavaScript/Hermes artifacts were one4,611,424-byte Android export and one4,618,097-byte iOS export. These are static bundle sizes, not APK/IPA installation/download sizes, frame timings or device memory results. The final harness inventories the corresponding final exports separately from Expo web assets.

Both hydrated synthetic discovery pages filtered correctly while the actual browser context was offline and recovered through an online reload. This proves local fixture behavior, not offline hosted booking success. Authenticated network interruption, uncertain commit recovery and actual concurrency have separate browser/hosted evidence in QA.md. The new timeout/HTTP503/held-response regressions use controlled transport faults with preserved filters; their original failures exposed the mobile route-persistence defect. That defect is fixed rather than weakening the reload assertions. Final same-method measurements will be reported separately; timing variation without a query/bundle optimization is not a speedup.

## Hosted baseline — 2026-12-10

`node scripts/booking-cloud.ts performance` reuses the pinned CPU Clinic / rantelio development project `pdraombytacqqseueuvf`, the canonical booking engine and invocation-owned cleanup. Node 24.22.3 on Windows sends real TLS HTTPS requests to the eu-west-1 development service over the developer's existing network. No network shaping, provider activation, quota changes, privileged application reads or cache clearing is involved. These small development measurements do not establish production capacity.

The completed corrected baseline is `.tools/stage17-performance-879043352cf8271d.json`, with the command output in `.tools/stage17-performance-corrected.log`. It contains all individual samples and safe SELECT query plans. The earlier December 5 attempt is retained as `.tools/stage17-performance-cfbf5dd53b26766e.json` / `stage17-performance-baseline.log`: it correctly failed because the harness supplied a ten-day calendar range beyond the existing seven-day contract, producing 25 VALIDATION responses. Correcting the benchmark input did not change application validation or query behavior; that failed run is not the successful baseline or an optimization comparison.

The successful synthetic baseline and SELECT plans are committed at [hosted performance baseline](evaluations/2026-12-10-performance-baseline.json).

The owned dataset comprises one published business, one location, one service, one provider, five supported synthetic Auth accounts, fourteen recurring weekly intervals, 24 seeded canonical appointments split between two customers, 24 customer inbox rows referencing real owned outbox events and twelve explicitly synthetic audit rows. Twelve additional appointments exercise create, reschedule and cancel. During measurement the whole project contained three businesses and 36 appointments. Only this invocation's fixtures and admission counters are cleaned; pre-existing accounts, sessions, inventory, storage and all 51 AI reservations remain protected by the original guard and strict 47-table hash comparison.

Nine read operations each have one first observed request, twelve sequential warm requests, and twelve requests with at most three in flight. Each mutation has twelve sequential samples. Total: 261 measured requests. Session setup, MFA and fixture creation are outside timings. Admin reads use actual TOTP-authenticated AAL2, customer/tenant reads use their real authenticated sessions, and public read RPCs are called through an owned authenticated customer to avoid shared anonymous load. Mutation fixtures use unique slots and idempotency keys; no abuse control is disabled. Read pagination is bounded to 12–50 items; the calendar range is seven days, insights use the same seven-day range, and availability examines one day.

"First observed" means the first request to that operation in this invocation. Server caches and genuine Supabase/database cold starts cannot be controlled; it is not a verified infrastructure cold-start measurement. The raw artifact records these nine separate timings. With twelve samples, nearest-rank p95 equals the maximum and is a coarse tail estimate. Failed and rate-limited responses remain in the measured denominator; the completed baseline has **0/261 errors and 0/261 rate limits**. Mutation timings include the full canonical transaction and HTTP round trip.

| Operation | Concurrency | Samples | Mean ms | Median ms | p95 ms | Maximum ms |
|---|---:|---:|---:|---:|---:|---:|
| Marketplace search | 1 | 12 | 157.2 | 148.1 | 261.0 | 261.0 |
| Marketplace search | 3 | 12 | 176.1 | 140.3 | 418.4 | 418.4 |
| Availability | 1 | 12 | 179.5 | 169.3 | 243.2 | 243.2 |
| Availability | 3 | 12 | 196.6 | 185.1 | 323.1 | 323.1 |
| Business profile | 1 | 12 | 129.1 | 123.8 | 169.4 | 169.4 |
| Business profile | 3 | 12 | 109.1 | 107.5 | 125.5 | 125.5 |
| Business calendar | 1 | 12 | 124.8 | 118.3 | 164.1 | 164.1 |
| Business calendar | 3 | 12 | 130.2 | 122.6 | 230.9 | 230.9 |
| Business insights | 1 | 12 | 159.2 | 159.0 | 180.3 | 180.3 |
| Business insights | 3 | 12 | 158.4 | 158.9 | 178.4 | 178.4 |
| Customer history | 1 | 12 | 121.9 | 120.7 | 149.8 | 149.8 |
| Customer history | 3 | 12 | 129.0 | 118.3 | 186.4 | 186.4 |
| Notification inbox | 1 | 12 | 121.8 | 119.8 | 143.7 | 143.7 |
| Notification inbox | 3 | 12 | 114.0 | 111.9 | 131.2 | 131.2 |
| Admin business queue | 1 | 12 | 168.6 | 163.1 | 210.5 | 210.5 |
| Admin business queue | 3 | 12 | 184.2 | 175.2 | 256.8 | 256.8 |
| Admin audit | 1 | 12 | 120.0 | 119.3 | 145.8 | 145.8 |
| Admin audit | 3 | 12 | 111.5 | 110.5 | 120.6 | 120.6 |
| Booking confirmation | 1 | 12 | 166.6 | 140.5 | 380.2 | 380.2 |
| Reschedule | 1 | 12 | 143.7 | 140.2 | 167.2 | 167.2 |
| Cancellation | 1 | 12 | 193.9 | 153.7 | 433.5 | 433.5 |

## Query review and repeatability

The harness runs EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) on four bounded, parameterized SELECT queries inside a transaction that always rolls back: owned business calendar, own customer history, own notification inbox and owned audit target. No mutation is EXPLAINed. Observed execution times were 18.673, 13.560, 0.110 and 15.669 ms respectively; complete plan trees, buffer counters, planning times and row counts are retained in the JSON. These are representative underlying access queries, not full plans of each security-definer RPC.

Existing customer/business/staff time indexes, inbox user/time and unread indexes, and audit target/time indexes support the inspected predicates. Small-table sequential scans and bounded sorts are appropriate for this fixture size. Public RPCs enforce their existing limits; calendar uses a maximum seven-day range and bounded pagination, and insight aggregates have existing bounded date input. No measured query bottleneck justified a schema/index migration, security-sensitive cache or application query optimization. Database advisors reported no warning/error SQL findings. A same-method final repeat is recorded separately below; variation without an application query change is reported as measurement variation, not a speedup.

Run the hosted harnesses sequentially. `node scripts/stage17-preservation.ts` verifies the separate Stage 1.7 snapshot, disabled AI/budget-zero/external-delivery/retention gates and the enabled notification cron job with actual successful runs. It never overwrites the Stage 1.6 snapshot. The final technical run must also complete the original database SQL suites, migration/type checks and advisors; initial Stage 1.7 verification passed all 890 assertions in 22 suites with 51 matching migrations.

Preservation scope is explicit: the historical Stage 1.6 JSON contains 47 table hashes and excludes the private tables added during Stage 1.6. It was first compared successfully, then copied to `.tools/stage17-preservation.json`. After the completed owned-fixture cleanup on December 10, `node scripts/stage17-preservation.ts --record-additional` exclusively created `.tools/stage17-additional-preservation.json` at `2026-12-10T09:29:48.520Z`. This adds six durable-table hashes (consent history, privacy audit, deletion fences, workflows, retention settings and retention runs), bringing subsequent strict verification to 53 tables. This supplemental coverage starts at that timestamp, not at stage entry; earlier tests rely on the reviewed exact invocation-owned cleanup boundaries for those new tables. Operational abuse admission windows and scheduler invocation nonces are excluded from the supplemental immutable-data comparison; owned admission rows are cleaned by exact actor ID, and shared counters are never reset.

## Booking reliability measured on actual connections

On December 10, the original hosted booking mode passed 56 checks and the completed-cleanup mode passed 21. The added `stage17` mode passed fifteen checks, including independent observed lock waits for price changes and suspension, actual dropped HTTP success after commit followed by canonical idempotent recovery, stored customer cancellation cutoff enforcement, the 2027 Europe/Nicosia spring gap and both distinct UTC instants of the autumn repeated local time. Existing suites cover same/adjacent/buffer slots, any staff, schedule/staff/location closures, conflicting reschedule rollback, duplicate keys, session and membership revocation/expiry, event/request equality, outbox deduplication and final GiST exclusion. Reviewed booking/deletion races are exercised by the existing privacy acceptance suite. No double booking or lost committed appointment was observed in the completed booking modes. Their logs are `.tools/stage17-booking-{concurrency,cleanup,extra}.log`.

The acceptance cleanup now removes only verified invocation-owned notification/delivery artifacts and abuse windows before deleting its owned fixtures, so an active in-app scheduler can run during testing. The guards remain transactionally enabled outside the narrow existing administrative cleanup transaction. The original account allowlist and synthetic-only project guard are unchanged.

## Completed hosted final comparison

The already-completed same-method final run is `.tools/stage17-performance-2a255d930fb86ff5.json`, committed as [final hosted measurements](evaluations/2026-12-10-performance-final.json). It used the same fixture composition, twelve samples per warm group, nine first-observed reads and concurrency1/3 read levels: **261/261 measured requests, zero errors and zero rate-limit responses**. No application query/index optimization occurred between the runs. Differences reflect network/cache/development variation; they are not established speedups or production capacity.

| Operation | Concurrency | Final mean ms | Final median ms | Final p95 ms | Final maximum ms |
|---|---:|---:|---:|---:|---:|
| Marketplace search | 1 | 164.9 | 159.1 | 216.0 | 216.0 |
| Marketplace search | 3 | 160.5 | 142.7 | 298.6 | 298.6 |
| Availability | 1 | 166.7 | 164.9 | 207.4 | 207.4 |
| Availability | 3 | 194.6 | 174.0 | 388.4 | 388.4 |
| Business profile | 1 | 117.4 | 119.7 | 130.9 | 130.9 |
| Business profile | 3 | 120.0 | 108.5 | 162.8 | 162.8 |
| Business calendar | 1 | 135.0 | 129.8 | 158.5 | 158.5 |
| Business calendar | 3 | 132.6 | 130.7 | 179.4 | 179.4 |
| Business insights | 1 | 164.6 | 169.1 | 190.5 | 190.5 |
| Business insights | 3 | 165.3 | 164.1 | 191.5 | 191.5 |
| Customer history | 1 | 128.3 | 126.1 | 159.3 | 159.3 |
| Customer history | 3 | 116.4 | 115.3 | 129.5 | 129.5 |
| Notification inbox | 1 | 125.1 | 121.8 | 154.3 | 154.3 |
| Notification inbox | 3 | 120.9 | 117.4 | 144.1 | 144.1 |
| Admin business queue | 1 | 160.3 | 160.0 | 180.2 | 180.2 |
| Admin business queue | 3 | 174.2 | 160.0 | 274.7 | 274.7 |
| Admin audit | 1 | 125.0 | 121.4 | 146.7 | 146.7 |
| Admin audit | 3 | 116.7 | 115.7 | 126.3 | 126.3 |
| Booking confirmation | 1 | 152.5 | 156.5 | 161.3 | 161.3 |
| Reschedule | 1 | 147.6 | 146.7 | 170.1 | 170.1 |
| Cancellation | 1 | 128.2 | 125.1 | 152.6 | 152.6 |

Representative sequential p95 comparisons are marketplace261.0→216.0ms, availability243.2→207.4ms, booking380.2→161.3ms, reschedule167.2→170.1ms and cancellation433.5→152.6ms. Both raw reports retain every observed sample and all query plans. The 54 original production-navigation samples remain preserved. A subsequent required SDK58 compatibility alignment changed the Expo artifacts, so only that affected platform was repeated below; unchanged hosted measurements and Next navigation samples were not repeated. No speculative performance optimization was applied.

## Affected Expo build repeat after SDK alignment

`node scripts/qa-web-performance.ts .tools/stage17-expo-performance-final.json expo-static` passed after the final clean SDK-aligned build:27 navigations across the same three Expo routes, offline filtering/online reload and the same cache-disabled150ms/200000Bps-down/100000Bps-up load. [Final Expo report](evaluations/2026-12-10-expo-performance-final.json) preserves the raw samples, browser metadata and final artifact inventory. Each warm group contains eight samples; first navigation is separate as above. Required compatibility updates are not claimed as a performance optimization.

| Expo route | Final mean ms | Final median ms | Baseline p95 ms | Final p95/max ms |
|---|---:|---:|---:|---:|
| Discovery | 641.8 | 643.6 | 677.9 | 651.7 |
| Business profile | 637.3 | 636.6 | 669.4 | 645.5 |
| Service selection | 622.7 | 622.3 | 655.0 | 644.3 |

Throttled discovery readiness was15810ms versus15767ms before alignment; offline synthetic filtering/reload still passed. The uncompressed limited-bandwidth cost therefore remains a staging/hosting validation concern rather than a claimed speedup. Final all-route Expo JS/CSS is2,575,351 bytes (628,792 gzip); Next static JS/CSS is1,282,406 bytes. Final native JavaScript/Hermes exports are4,633,305 bytes Android and4,640,205 bytes iOS. These are export bytes, not installed-app sizes or executed native performance measurements. No additional hosted benchmark or AI evaluation was needed for the platform patch.
