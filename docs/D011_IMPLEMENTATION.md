# D0.1.1 profile and native booking calendar

**Final gate update (2026-12-13):** the exact corrected migration is now approved, installed once and verified; history53, actual public RPC smoke and generated-type drift/advisors pass. Both identified browser regressions are corrected and pass focused checks. See [D011_FINAL_GATES](D011_FINAL_GATES.md). Prior pending/stopped notes below are historical and superseded.

Current recovery/compatibility evidence: [D011_MIGRATION_RECOVERY](D011_MIGRATION_RECOVERY.md). Expo58.1.3/Router58.1.0 are now explicitly authorized and installed. The calendar SQL is corrected/rollback-tested, still pending hosted approval. Prior implementation evidence below is preserved.

Status: implementation prepared for founder visual review on `design/d0.1-customer-home`, draftPR20. The additional day-summary migration is **prepared only**, pending separate founder approval and hosted verification. Live closed/fully-booked reason classification is not complete. D0.2 has not started; no merge or deployment.

## Delivered UI

Home has permanent database-owned categories, exact category/city navigation and honest empty-category screens. Existing native iOS tabs remain system controls with LiquidGlass where the OS supports it and the system fallback elsewhere. The focused category entry is the only Explore change; the Search redesign is deferred.

Business profiles have real media or a neutral missing-photo state, public identity/rating/verification, eligible services, staff, public review pagination/reporting, About/contact/branches/hours/policies and a safe-area booking footer. Public data supplies every live price and duration; synthetic photography is explicitly labeled. Real sharing uses the existing validated canonical booking URL. Favorites preserve auth and hydration gates. Scroll section navigation respects reduced motion.

Service details use an ExpoRouter native formSheet with system dismissal/grabber, plus an accessible web dialog fallback. Continuation replaces the sheet with the existing booking route. Exact service/location/discovery context survives navigation and dismissal, including close during loading/failure. No per-card availability search or booking mutation occurs.

The date/time screen uses a Monday-first monthly calendar, server-bound month navigation, localized dates, semantic date states, actual offer times, selected service/staff/location summary and a safe-area review footer. Dates and months outside the booking horizon are disabled; malformed/nonexistent/old/future links recover to server bounds. Changing date clears the selected instant. Any-professional times are deduplicated by actual instant while retaining the first canonical server offer. Repeated Cyprus clock times during DST show their distinct UTC offsets. Only canonical offers can proceed to existing fresh review, explicit confirmation and conflict/recovery handling.

The summary loader cancels old identities/months, expires mounted data after30seconds and supports manual/focus refresh. Until `get_availability_days` is installed, only a missing-RPC error permits a conservative fallback: sequential supported7day windows with cursor pagination, at most40pages per window, failclosed on repeated cursors, caps, cancellation, rate/network failures or partial responses. Completed zero-offer dates are generic unavailable; they are never inferred closed or fullybooked. Time grids contain only returned live offers, never invented disabled slots.

The explicit synthetic calendar demonstrates all required states, disabled candidate times and an uncommitted review. It cannot create a real booking.

## Backend status

The approved taxonomy migration `20261212183254_platform_taxonomy.sql` was applied once and verified previously:55focused hosted assertions,54protected existing-table hashes unchanged, all10users and51AI reservations preserved, unchanged classifications/bookings, generated types/drift and advisors passed, AI disabled/budget0. Full details: [D011_TAXONOMY](D011_TAXONOMY.md). No taxonomy replay or further hosted writes occurred during this resume.

The additional functions-only proposal `20261213080000_public_availability_days.sql` exposes only ordered date/state pairs and clock/timezone using canonical candidate logic. It has independent source security review, strict shared contracts/API tests and38prepared rollback-only SQL assertions. It remains unexecuted. Its exact SHA256 and approval/verification boundaries are in [D011_AVAILABILITY_DAYS](D011_AVAILABILITY_DAYS.md). No generated hosted types claim an uninstalled RPC.

## Architecture and compatibility

Installed Expo58.1.2, Router58.0.35, ReactNative0.88.2 retained. Earlier compatibility inspection recommended upstream patch versions; none were installed. No dependency or lockfile change. No shadcn, Tailwind, Radix, react-day-picker, date-fns, icon package or stock image download was introduced. The supplied web calendar was visual/interaction inspiration per the explicit native brief. Existing component path is `apps/mobile/src/components`; tokens remain in `packages/design-tokens` and copy in `packages/i18n`. Creating a parallel root `/components/ui` or Tailwind setup would replace the existing architecture unnecessarily.

Principal changed areas: mobile profile/calendar components and feature modules, business service-detail route/root navigation, Home/category entry, shared taxonomy/day-summary contracts and API adapters, design tokens/localization, focused native/browser tests and SQL proposal/tests. Existing booking mutation/recovery orchestration is retained.

## Verification

- Final full mobile suite **108/108 across21suites** passed, including loading/failure sheet dismissal, malformed dates, semantic date states, pagination/cancellation and real route review navigation.
- Home/category native21/21 and browser5/5 passed, plus final Nutritionists header recapture1/1.
- Profile/calendar/existing guest and recovery booking browser6/6 passed, including profile and calendar WCAG2A/AA/2.1AA axe checks with zero violations.
- Shared day-summary contract/API and existing availability10/10 passed; separate migration-source guards2/2 passed. These are local assertions, not SQL execution.
- Four affected legacy mobile browser regressions pass (the prehydration favorite case was observed failing, corrected and rerun successfully). Final affected profile/sheet browser and axe check passes after the last branch-context fix.
- Mobile, contracts, API-client, i18n and tools TypeScript passed; affected lint passed. Staged credential exposure scan passes93files without printing secret values. New route includes matching static provider params. Large native/web exports were not repeated because C: had less than300MB free. No existing files or generated evidence were deleted.
- Independent reviews corrected failed-refresh feedback, branch context during dismissal, malformed date navigation, exact DST horizon semantics, synthetic favorite hydration and web accessibility semantics. No warnings were suppressed.

Actual running-application screenshots: [Home/categories](evidence/d011-taxonomy/), [profile/sheet](evidence/d011-profile/), [calendar](evidence/d011-calendar/). Files named synthetic use explicit preview fixtures; public/live-shaped fixture screenshots intercept all hosted requests. The red/closed calendar screenshot demonstrates the proposed summary contract using network fixtures; it is **not hosted day-summary evidence**. No physical iOS/Android execution is claimed.

## Preview and focused checks

From `C:/Users/Pavlos/Documents/appointoSaaS/AppointoSaaS/.tools/d01-home` in PowerShell:

```powershell
$env:PATH='C:/Users/Pavlos/Documents/appointoSaaS/AppointoSaaS/.tools/node-v24.22.3-win-x64;'+$env:PATH
npm run dev:web --workspace=@rantelio/mobile -- --port 8082 --max-workers 2
```

Open `http://localhost:8082/?preview=synthetic` or `http://localhost:8082/business/forma?preview=synthetic`. Choose Bookappointment, a service, professional and Continue to see the isolated demo calendar. Preferences remain in Profile/header controls. Live mode uses the existing public-only ignored Expo environment; no server credential belongs there.

```powershell
npm test --workspace=@rantelio/mobile -- --testMatch '**/src/**/*.test.tsx'
npm run typecheck --workspace=@rantelio/mobile
npm run lint --workspace=@rantelio/mobile
npx playwright test --config=playwright.profile.config.ts
npx playwright test --config=playwright.home.config.ts tests/e2e/home.spec.ts --trace=off
```

Skills actually used: official Expo overview/nativeUI/designsystem/router/animation/datafetching; ExpoUI consulted for appropriate controls (not installed; custom availability semantics and existing Router sheet use existing compatible components). Scoped Supabase/Postgres guidance for the migration and privilege review. Planning, TDD, systematic debugging, parallel independent tasks, code review and verification guidance supported implementation. No Figma.

AI remains disabled/budgetzero. Real email/push, paid services, Stage1.8, D0.2, merge and deployment remain untouched. Founder visual approval and any separate day-summary hosted approval are still open gates.
