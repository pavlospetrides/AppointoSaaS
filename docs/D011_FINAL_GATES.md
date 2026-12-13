# D0.1.1 final gates

Founder-approved corrected migration `20261213080000_public_availability_days.sql` is now **installed and verified** on `pdraombytacqqseueuvf`. Exact approved/local/committed SHA256:

`6538b4343c44fc2636effd6844cf40aefe130d2675a927acbe8bca25b5f65a8f`

## Hosted application and focused checks

The guarded process verified the healthy pinned project, exact approved bytes, unchanged installed canonical definitions, only this pending file and all protected data before application. It reused the completed254SQL assertions,16original-scheduler comparisons, public permission/tenant/DST/rate/performance evidence and independent review. The SQL and its exact history entry were committed once. Taxonomy was not reapplied. A preliminary transaction was rolled back when catalog-deparsed names differed under the migration's empty connection search_path; the verification session now restores its original search_path before comparing metadata. No schema or function security boundary was weakened.

History is53 and matches all local versions. Actual public database types were generated and independently regenerated with zero drift. The API now uses that installed generated RPC type directly; its temporary prospective type is removed. Database advisors report **No issues found**.

Post-install actual public RPC checks passed as anon and authenticated. A real anonymous HTTPS POST to `/rest/v1/rpc/get_availability_days` returned200 in630ms for actual published inventory, exposing only clock/timezone and date/state fields; the actual current date was closed. A further four-state smoke exercised the installed public RPC under anon with an invocation-owned tenant: available,fully_booked,closed,unavailable. Fixtures and their counters were rolled back. This confirms live day-state support rather than a synthetic or frontend-inferred classification.

All56 full protected-table hashes were unchanged across installation before the HTTP smoke. After the smoke,55 full-table hashes and all56 existing-row baseline hashes remain unchanged; the sole expected addition is one new anonymous availability-quota row with31units. No old quota row was modified. That accounting entry is retained normally rather than erased to bypass the limiter. All12current users, businesses, services, bookings, classifications and51AI reservations remain preserved. Existing function definitions (except the two reviewed canonical helper/wrapper changes), ACL/RLS/policies remain preserved. AI is disabled/budgetzero. Evidence is retained in ignored server-only `.tools/d011-calendar-*` files.

## Two CI browser corrections

The live profile fixture had no services. Its test now explicitly requires the no-bookable-services state and zero actionable booking links. It then supplies an eligible returned service/staff/location fixture and requires exactly one booking action, the canonical booking pathname, retained validated city/discovery context and actual navigation to that route. Greek/dark narrow layout and unverified-state checks remain covered using preferences in their existing Profile location. No misleading booking action was added to the product.

The favorite failure was a hydration/document-lifecycle race in a test of intentionally in-memory demo state. Before hydration, Home deliberately exposes SSR anchors. A deterministic held-entry-bundle probe confirmed that following that anchor creates a new document and returning to Home loses the demo state; a hydrated client path retained it. The test now waits for the hydrated-only Home city control and confirms Saved before navigating back. The favorite control's existing disabled-until-ready guard remains. The test still verifies the saved business in Favorites and still requires demo favorites to reset after reload. Real account persistence code is unchanged.

The two affected browser tests pass, unchanged timeouts/retries and no sleeps/skips. Affected browser lint/tools TypeScript are checked before push. Prior108native tests, six affected browser checks and full CI builds/exports/SDK compatibility on890a7e6 remain valid; no full local suite is repeated. The only direct dependency updates remain Expo58.1.3 and Router58.1.0, with ReactNative0.88.2 retained. Existing CI performs final full verification after this push; authoritative conclusions are linked in PR20 and the final handoff.

## Preview and final approval

```powershell
cd C:/Users/Pavlos/Documents/appointoSaaS/AppointoSaaS/.tools/d01-home
$env:PATH='C:/Users/Pavlos/Documents/appointoSaaS/AppointoSaaS/.tools/node-v24.22.3-win-x64;'+$env:PATH
# Local browser preview
npm run dev:web --workspace=@rantelio/mobile -- --port 8082 --max-workers 2
# Expo Go, same local network; scan the displayed QR code
npm run dev --workspace=@rantelio/mobile -- --port 8082
```

Use the existing public-only Expo environment. Live mode now reaches the installed day-summary RPC. Explicit demo preview remains available at `http://localhost:8082/?preview=synthetic` and never makes real bookings. Use the existing browser or native server on a port, not both simultaneously on that port.

Physical iOS/Android execution is not claimed. PR20 stays draft for final founder visual approval. No merge, deployment, paid service, Stage1.8 or D0.2 work.
