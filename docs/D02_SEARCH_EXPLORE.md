# D0.2 Search & Explore

Founder-authorized D0.2 is implemented on `design/d0.2-search-explore`, based on merged main `88c4c4de26dba698b9cc955679ad635ad995fcbb`. Main includes `0ca3be3`; main push CI[49106554724](https://github.com/pavlospetrides/AppointoSaaS/actions/runs/49106554724) passed. The clean existing design worktree was reused because disk space was approximately195MB. The Stage1.8 workspace/branch and its untracked files were left untouched.

## Behavior and decisions

- Initial Explore requests the authoritative permanent taxonomy and displays all15 categories, including empty and legacy entries, in server order. Bundled category icons avoid unrelated or unlicensed stock photographs. Categories keep exact canonical slugs and selected city.
- Business/service search submits explicitly; English/Greek category suggestions are local and bounded. No remote search history, analytics, AI calls or per-keystroke requests. Existing backend aliases and filtering remain authoritative.
- Compact applied-search header, synchronized Today/Tomorrow/Under€15 chips, supported sorts and photograph-led cards replace the exposed technical form. Under€15 means1499integer cents. Ratings/counts/verification/distance appear only when actually returned. Missing/failed photos use a neutral fallback. A changed cover can recover after a prior image failure.
- Router `formSheet` provides native presentation; the existing accessible web sheet frame now supports named dialogs, inputs in the focus trap, Escape, backdrop dismissal and focus restoration. `@expo/ui` is not installed; no dependency was added. The price slider has native adjustable semantics and a keyboard-accessible HTML range fallback on web.
- Sheet state is independent of applied query state. Apply validates and replaces all filters atomically with a null cursor. Reset changes only the draft, preserving search/city/origin context; Cancel/close discards it. Default settings do not inflate the active-filter count. Relevance is not mislabeled popularity. Distance is disabled without a validated coordinate pair; raw coordinate inputs are absent.
- Any date, Today, Tomorrow, This week (today through Sunday) and custom range use Europe/Nicosia calendar dates. The UI shares calendar geometry with the booking calendar, without importing service-specific availability classifications. More than seven inclusive days is rejected explicitly. Morning09–12, Afternoon12–17, Evening17–24 and optional half-hour custom time choices map to canonical intervals. Incoming valid finer-grained times remain preserved.
- The existing cancellable feed now also exposes authoritative page state and failed-operation type. Results load12at a time, deduplicate business IDs and consumed cursors, cancel obsolete requests and retain valid content on refresh/page errors. Initial errors, rate limits, no businesses, empty categories, no slots and failed pagination stay distinct. Incompatible-query results are hidden immediately.
- Invalid/repeated/inconsistent discovery parameters fail closed. Search/filter controls remain disabled until explicit recovery from an invalid entry. Filtered empty results do not falsely claim an entire category has no businesses. Custom applied date ranges are visible when the sheet reopens.
- Business identity/media links retain discovery context. Cards reuse actor-bound favorites and `marketplaceBookingPath`, retaining exact location/service and returned staff/date/instant. No-offer results say View availability. Booking review, confirmation, stale-offer/price/conflict/idempotency logic is unchanged.

## Changed areas

New Explore query model, screen, filters route, result card, price slider, marketplace date-range control, translations and scoped design tokens. Navigation hides the duplicated Explore header and registers the filter sheet; the five-tab native/Liquid Glass implementation is retained. The existing public feed and web sheet frame receive small reusable additions. Home, Business Profile and booking calendar designs are unchanged.

Mobile browser marketplace scenarios now live in `tests/e2e/explore-mobile.spec.ts`; their web counterparts remain in `marketplace.spec.ts`. The rewritten mobile scenarios retain compound-filter, stale-response, exact-offer, distance, invalid-input and accessibility coverage. Existing synthetic price/sort/city assertions use explicit submission and sheet Apply. Home browser checks are now also included in full CI. No assertion, timeout, retry or check was weakened or suppressed.

## Verification

- Shared suite:382tests/50files passed using pinned Node24.22.3.
- Full native suite:120tests/24suites passed locally; final affected suites18/18passed after the review corrections. Earlier full GitHub verification also passed121native tests after the custom-range regression was added. Native tests cover actual components and router behavior, not physical devices.
- Mobile TypeScript, tools TypeScript, mobile workspace lint and affected shared/browser lint passed. Dependency versions remain Expo58.1.3, Router58.1.0 and React Native0.88.2; no lockfile change.
- Browser verification exercised39unique scenarios covering Explore, Home, profiles, booking and synthetic previews. Final affected checks passed18/18 plus the retained favorites/demo recovery check1/1; remaining unchanged regressions passed in the broader run. Full CI discovers104browser tests. GitHub CI results are recorded in the PR and final handoff.
- A final keyboard check exposed focus restoration before the parent screen left its inert state. Explicit opener IDs and deferred restoration correct both touch and keyboard entry; the retained Greek/dark regression now asserts restored focus. Final focused browser checks3/3passed, including profile navigation and quick filters.
- Live public browsing confirmed15taxonomy categories and the empty Nutritionists category. [Screenshot index](evidence/d02-explore/README.md) distinguishes live and intercepted network-fixture evidence.

The initial full native attempt ran out of disk while writing one Jest transform cache (23suites/109tests passed; Home could not transform). A fresh scoped cache completed the full120tests. A stale Metro module after route edits required restarting the existing local preview. The first browser run after restart began before the server listened, so the first five connection failures were rerun once ready. A deeply nested Explore SSR list also overflowed the server renderer; Explore now follows Home's stable server shell and mounts interactive lists after hydration. The synthetic error/retry check explicitly submits search from the new discovery grid, retaining shared DataState recovery. The retained demo tab regression also exposed a second navigation before hydration; it now waits for the existing hydrated Home city control, preserving all favorites/reload/appointments/assistant assertions. Route assertions wait for actual URL commitment, without arbitrary sleeps or increased timeouts.

The first completed CI browser run passed100/104. Four retained assertions still targeted the removed exposed Explore form or inspected the URL before navigation committed. The assistant-to-ordinary-search handoff now checks the same exact city/service/cents in the canonical URL and sheet; hydration cases require controls to remain absent before handlers mount, then preserve explicit recovery/submission and the original matched-price checks. Home category recovery waits for the committed URL. These are test-interface updates only; AI code and activation are unchanged. Final CI results are linked from the PR.

## Delivery

Implementation commit: `cbd237a421af34889437b2268a22438813b2d1dd`. [Draft PR21](https://github.com/pavlospetrides/AppointoSaaS/pull/21) targets main and carries the final GitHub CI results. [Initial push workflow](https://github.com/pavlospetrides/AppointoSaaS/actions/runs/49112791672) was started automatically. Founder visual approval remains open.

## Boundaries and approval

No migrations, database mutations, hosted fixture seeding, AI/provider activation, dependency installation, Vercel deployment or app-store publication. Existing database/AI preservation evidence, including51AI reservations, is retained; no new hash audit is claimed. AI stays disabled and budget zero. The local preview was stopped when disk space became effectively exhausted. Automatic approval review blocked removal of the ignored task Jest cache, so it remains in `.tools/d02-jest-cache`. Full exports/Doctor/builds are delegated to existing GitHub CI because of local disk limits.

Physical iOS/Android and Expo Go execution remain unverified. The system sheet, slider gesture and native keyboard behavior require device review. Manual location entry is supported; no location package, permission prompt or invented coordinates were added. Screenshot cover photography is explicitly fixture-only.

D0.2 awaits founder visual approval and must not be merged automatically. Stage1.8 remains separate and PARTIAL/BLOCKED, roadmap progress remains18/21, and D0.3 has not started.

Skills used: brainstorming/planning/executing-plans for the supplied design; worktree isolation; Expo overview/native UI/design system/router/animation/data fetching/UI for platform decisions; TDD/systematic debugging; one independent code review and verification-before-completion. Current Router documentation was checked through Context7; 21st results were consulted but no web component or dependency was imported into the native app.
