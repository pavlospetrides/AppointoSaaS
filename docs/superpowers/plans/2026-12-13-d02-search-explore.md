# D0.2 Search & Explore Implementation Plan

> Execute inline with executing-plans; the founder supplied and authorized the complete D0.2 design and delivery scope.

**Goal:** Replace customer Explore with permanent category discovery, truthful photograph-led results and atomic native sheet filters.

**Architecture:** Keep the existing taxonomy, marketplace RPC, public media proxy, actor-bound favorites and canonical booking paths. Add an Explore query model, cancellable paginated feed and route-based filter sheet; keep synthetic previews explicitly isolated. Reuse semantic tokens and calendar month geometry without service-specific availability classifications.

**Tech stack:** Existing Expo 58.1.3, Router 58.1.0, React Native 0.88.2; no dependencies or migrations.

**Spec:** Founder D0.2 request supplied 2026-12-13 and its three screen references.

## Constraints and review focus

- Preserve Stage 1.8 workspace, all data and 51 AI reservations; AI disabled/budget zero. No deployments, migrations or merge.
- Preserve exact category matching, EUR integer cents, seven-day inclusive maximum and Europe/Nicosia dates.
- Invalid/repeated route parameters fail closed; an unknown category cannot broaden results.
- Filter sheet Cancel and swipe dismissal discard draft; Apply atomically resets pagination; Reset keeps search/city context.
- Obsolete requests cannot display results, pagination deduplicates businesses/cursors, refresh failures retain valid results.
- No-offer cards say View availability; only returned offers supply appointment identities.
- Native tabs and booking review safeguards remain unchanged. No new motion, so reduced motion needs no custom animation.

## Tasks

- [x] Query model and feed: add tests for route validation, prices, date boundaries, synchronized presets/count, stale/cancelled requests, refresh/pagination errors and cursor loops. Run RED, implement, run GREEN.
- [x] Explore screen and cards: add native tests for ordered permanent grid, submitted bilingual search, local category suggestions, genuine result/offer data and navigation. Implement responsive grid, compact search, quick filters, virtualized feed and distinct states.
- [x] Native filter route: test Apply/Cancel/Reset, city/district, price, dates/time and sorts; implement Router formSheet with accessible web dialog fallback, range calendar, price slider and disabled distance without origin.
- [x] Run affected native/shared tests, TypeScript, lint and browser regression checks; capture labeled actual application screenshots. Preserve prior valid Home/profile/calendar evidence.
- [x] Review complete diff, document actual results/limitations in D02 report and synchronize STATUS/ROADMAP; commit, push dedicated branch and open draft PR21.
- [ ] Confirm final GitHub CI and stop for founder visual approval (no automatic merge).

## Baseline evidence

Clean existing design worktree reused because C: has approximately195MB free. Main88c4c4d includes0ca3be3; PR20 merged. Main push CI49106554724 completed successfully. Stage1.8 branch and unrelated untracked files preserved. No installation or large export planned locally; existing dependencies and Metro cache reused.
