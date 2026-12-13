# D0.1 customer Home — founder visual review

Branch `design/d0.1-customer-home` starts at verified Stage 1.7 merge `3a605fb0fec64f6c989185e18f7be9e3b7d73362`. Implementation is isolated in `.tools/d01-home`; the active Stage 1.8 checkout, branch and draft PR #19 are untouched. D0.1 is a separate design review, not completion of Stages 1.8–2.0. Progress remains 18/21.

The founder approved implementation directly in code and supplied a compact mobile reference. Home now follows its visual hierarchy: small wordmark and notification bell, city selector, “Make time for you.”, rounded search, horizontal category icons, cobalt assistant, business carousels and a continuous discovery feed. Existing ivory/white/cobalt/ink/muted tokens and dark palette remain authoritative. No Figma, new dependency or SDK upgrade.

## Behavior and data

- Search and supported category selections pass validated discovery filters to the existing Explore screen. City selection updates existing shared city state; arbitrary city filters remain available in Explore. Incoming invalid filters block catalogue requests. Business links retain the discovery context used by booking and return navigation.
- Near you is explicitly scoped to the selected city. No distances are invented. The existing public `list_marketplace_categories` and `search_marketplace` APIs supply all live inventory. Available today appears only when the canonical result contains an actual offer. No popularity, review, discount or availability claims are fabricated.
- The vertical FlatList accumulates pages of 12 using existing keyset cursors. It cancels obsolete queries, deduplicates IDs/cursors and supports incremental load, refresh and recovery.
- Cards show returned service starting prices and actual ratings/review counts only when present. Existing public media IDs resolve through the existing media proxy. Missing/failed photos use a neutral fallback. Persistent live-media caching remains disabled, preserving the existing media visibility boundary.
- Favorite hearts use existing actor-bound account commands, disable repeated submissions, refresh saved state after success and retain retry feedback on failure. Previous actor state is concealed during account validation and on actor changes. Guests retain the safe sign-in destination.
- Notifications, authentication, booking rules, assistant feature gates and all destination screens retain their existing implementation. The Home assistant explicitly says AI is unavailable. No OpenAI calls, hosted catalogue/customer mutations, delivery activation or budget changes were performed. Historical preservation evidence for the 51 AI reservations is reused, not represented as a new database audit.
- Explicit synthetic mode uses existing fixtures and illustrative photos, visibly labeled as a demo. It never falls back into the live loader. A lightweight server loading shell avoids deeply nested-list SSR overflow on this Windows Expo Web renderer; synthetic provider links remain navigable before hydration. Full lists mount after hydration.

## Navigation and native limits

The five paths remain `/`, `/explore`, `/assistant`, `/appointments`, `/profile`, with their existing accessible destination names. Home has its compact in-content header; language and theme controls remain reachable through the existing Profile header. Favorites remain directly reachable beside Discover more.

iOS uses the installed `expo-router/native-tabs` and SF Symbols. The system UITabBar supplies native Liquid Glass when supported by the OS and Expo Go runtime; older iOS uses the system tab bar fallback. Android and Expo Web retain a compact opaque tab bar using existing components. Safe areas, active accent colors and destination headers are preserved. No `expo-glass-effect` or `@expo/ui` package is needed for this navigation path.

No custom animation library or timing animation was introduced. Scrolling, refresh and navigation use platform defaults, including system reduced-motion behavior. Press interactions navigate immediately. Native Liquid Glass, VoiceOver/TalkBack, Dynamic Type and physical-device gesture performance were **not tested** on this Windows host. JS exports do not constitute native device acceptance. If a particular Expo Go binary cannot display Liquid Glass, its native opaque tab bar is the preview fallback; no paid membership or cloud build is required to review the screen.

## Local preview

Use the existing pinned Node 24.22.3 / npm 11.19.1. From this machine:

```powershell
Set-Location 'C:\Users\Pavlos\Documents\appointoSaaS\AppointoSaaS\.tools\d01-home'
$env:PATH='C:\Users\Pavlos\Documents\appointoSaaS\AppointoSaaS\.tools\node-v24.22.3-win-x64;'+$env:PATH
```

An ignored **public-only** `apps/mobile/.env.local` was prepared from the existing approved development configuration. The endpoint was checked against `https://pdraombytacqqseueuvf.supabase.co`; private keys and server secrets were not copied. On another checkout, configure the existing public environment per `.env.example` and run `npm ci` first. Live photos also require the existing media proxy at `EXPO_PUBLIC_SITE_URL`; no replacement backend was created.

Expo Web:

```powershell
npm run dev:web --workspace=@rantelio/mobile -- --port 8082 --max-workers 2
```

Open `http://localhost:8082/` for the live catalogue or `http://localhost:8082/?preview=synthetic` for the labeled visual preview. Change language/theme from Profile, then return Home. The synthetic preview's ordinary Settings screen also provides loading, empty and error-state controls.

Expo Go, in a separate terminal with the same working directory and Node PATH:

```powershell
npm run dev --workspace=@rantelio/mobile -- --go --port 8083 --max-workers 2
```

Scan the terminal QR code using a compatible SDK 58 Expo Go app on the same local network. For a credential-free synthetic session, use its development URL with `--/` and `?preview=synthetic` appended (for example `exp://<printed-LAN-IP>:8083/--/?preview=synthetic`). Use the printed LAN address, not `localhost`, on a physical phone. This launch was not performed on a device here.

## Evidence and checks

Actual Expo Web captures are in [evidence/d01-home](evidence/d01-home/README.md). Live and synthetic evidence are labeled separately. A read-only public catalogue check returned one category and one published Limassol business, with no cover photo; the live fallback is therefore intentional. The design does not add unsupported categories merely to fill the reference layout.

Checks: Expo compatibility passed; dependencies unchanged. Mobile Jest **61/61** (13 suites, including 19 new Home tests), affected lint and repository TypeScript passed. Focused Home browser **4/4** passed with axe/screenshots. Later 53-test regression was interrupted by full C: storage (ENOSPC), and is not accepted as passing. All platform bundles compiled; final export persistence failed ENOSPC, exit 1, so full export is not passing. Final screenshot regeneration/local Git synchronization also need disk space. Cleanup was rejected by automatic approval review; compression did not resolve capacity. Draft delivery uses connected GitHub tools. Independent review fixes passed regression tests/re-review. Existing Stage 1.7 hosted evidence is reused; native/device checks remain unperformed.

## Skills used

Official Expo `expo-overview` (SDK routing), `expo-native-ui` (mobile composition), `expo-design-system` (existing token extension), `expo-router` (version-matched native tabs), `expo-animation` (platform-default motion decision), `expo-data-fetching` (cancellation, four states, pagination) and `expo-ui` (consulted for component selection; no installation needed for virtualized feeds/existing controls).

Process: approved brief, isolated worktree, implementation plan, focused tests, debugging and independent review. In-app browser discovery returned no connection; repository Playwright tooling captured Expo Web. Existing Supabase safeguards were retained.
