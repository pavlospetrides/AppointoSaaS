# Business calendar timeline

2026-12-27. Local follow-up on draft [PR #24](https://github.com/pavlospetrides/AppointoSaaS/pull/24), branch `fix/onboarding-saves-redesign`, starting at `b8e0ed7`. No commit, push, migration, merge, or deployment. Existing modified evidence images and local skill files are preserved. Roadmap progress remains 18/21; Stage 1.8 remains blocked.

## Behavior

The live web calendar and native workspace use the supplied Tasks & Events Timeline structure: rounded weekly selector, selected-day pill, scrollable hour rules, tinted appointment cards, and short transitions. Both start with **All employees**. A complete-roster color map is shared across platforms and independent of employee filtering or roster ordering. Names accompany colors. Overlap groups receive separate lanes, with horizontal scrolling on narrow screens to retain readable card widths. Short appointments reserve a minimum readable visual height; printed start/end times and protected booking duration remain authoritative.

Cards show customer, service, professional and Cyprus time, and open the existing appointment details/actions. Date entry, previous/next week and Today work across month/year boundaries. Existing secondary filters, month/agenda controls and daily dashboard metrics remain available. Native implements real `View`, `Pressable`, `ScrollView`, `Text` and `Animated` controls; the calendar uses no WebView or screenshot. Greek/English and light/dark use existing application preferences/tokens; reduced-motion preferences disable entrance animation.

The + button and half-hour cells open the existing management booking form within the calendar, carrying the selected date, instant and employee. Employee-prefilled inventory selects a compatible service/location. The requested instant is matched by timestamp, including equivalent `Z`/`.000Z` representations, only against returned availability. Availability pagination includes later-page offers before prefilling. A tapped time is a request to check availability, never a promise that it is bookable. Customer phone remains required by the existing manual-booking contract.

No backend capability or schema was added. Both clients retain `get_management_inventory`, `search_management_availability`, `prepare_management_intent`, `run_management_intent`, exact-key recovery and explicit confirmation. Working intervals, breaks, closures, buffers, prices and concurrent conflicts remain backend decisions. Actor/business binding, staff read-only scope and tenant authorization are unchanged. Calendar reads exhaust the existing bounded pagination API; native month queries still compose bounded week requests. Successful authoritative confirmation refreshes the calendar. No optimistic booking is inserted.

## Verification

- `npm run verify`: passed — lint, all workspace/tools types, 472 shared tests, 251 native tests, Next build, Android/iOS/web exports, SDK compatibility, Expo Doctor 20/20.
- `npm exec playwright test`: passed, all 117 cases (109 existing + 8 new). New journeys cover employee filtering, second-page simultaneous appointments, week/Today/details navigation, Greek/dark 320px layout, exact prefill from paginated availability, explicit manual confirmation, refresh/reload, conflict recovery and staff read-only controls. Existing regression assertions are retained.
- Final native calendar/workspace lint/types and 9 focused native tests passed after retaining daily dashboard query semantics; final Android/iOS/web exports also passed. Credential exposure scanning passed across 246 public artifacts.
- `npm run test:db`: **blocked before SQL suites/mutations** by the existing guard: `Project contains non-fixture Auth users; no mutation permitted.` The guard was not bypassed. No new hosted persistence, concurrency, working-hours or cross-tenant acceptance is claimed. The existing SQL tests remain unchanged. Safe next step: use the existing invocation-owned hosted acceptance harness after its fixture guards can accommodate the explicitly designated test accounts; do not broaden mutation access or install SQL for this UI change.
- No emulator, simulator or physical device was available. Native component execution and native bundle exports are verified; browser renders of React Native are **not** iPhone/Android device screenshots. Physical native rendering, touch/keyboard and device acceptance remain pending.

The web visual/interaction tests mount the actual production `BusinessCalendar` and transports inside a test-only Vite shell with mocked authentication/navigation and routed API fixtures. They do not bypass or test the production Next server authorization guard. The shell exists only under `tests/e2e/calendar-harness`, creates no production route and ships no synthetic booking backend. Persistence/reload and conflict assertions here are explicitly fixture-backed. The native browser journeys render the real Expo workspace with routed RPC fixtures. An existing native workspace fixture date was corrected to match its appointment; its month/filter/detail/professional-save assertions remain.

The first browser pass caught fixture errors: a mutation returned an overbroad appointment instead of the strict confirmation contract, and frozen `Date.now()` prevented the native JS animation from advancing. The final fixture returns exact confirmation/recovery schemas and uses an advancing test clock; opacity assertions remain in place. See [Playwright clock guidance](https://playwright.dev/docs/clock#consistent-time-and-timers). No assertions, retries, or timeouts were weakened.

## Visual review

Reference: the user-supplied `tasks-events-timeline.tsx`, also available as [Tasks & Events Timeline](https://21st.dev/@emiralbayrak038/components/tasks-events-timeline). Published reference capture (local artifact excluded from GitHub) uses the matching original component preview, selected on Monday. It is a design reference, not application or booking evidence.

| Render | Evidence |
| --- | --- |
| Web, desktop English/light | Calendar (local artifact excluded from GitHub) |
| Web, 320px Greek/dark | Calendar (local artifact excluded from GitHub) |
| React Native browser, 390px English/light | Calendar (local artifact excluded from GitHub) |
| React Native browser, 320px Greek/dark | Calendar (local artifact excluded from GitHub) |
| Confirmed manual booking, fixture reload | Web (local artifact excluded from GitHub), native browser (local artifact excluded from GitHub) |

Comparison checks the weekly rhythm, inverted selected pill, rounded neutral container, hourly axis, colored left rails/tinted cards, and transitions against the reference. Appointment/contact labels replace its generic meetings/tasks. The live calendar intentionally has week/Today navigation, an employee legend, a taller viewport and collision lanes; avatars/task checkboxes are not invented. Existing Rantelio colors and fonts remain. This is a structural/visual review, not a pixel-match claim. Native platform rendering still requires device screenshots.

All 235 existing evidence files were backed up before broad browser verification and verified byte-for-byte after restoration. Only the new `business-timeline` captures belong to this follow-up. Skill used: `verification-before-completion` — evidence before pass/completion claims. The 21st UI code check reported no findings for the timeline component.
