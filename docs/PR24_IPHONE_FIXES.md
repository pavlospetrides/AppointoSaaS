# PR #24 physical iPhone follow-up

Continues `fix/onboarding-saves-redesign` from `4e0e554`. The supplied fixes-pack PNGs are layout references; their names, schedules and addresses are not application data. Scope: the four reported device issues plus optional per-professional photos. PR stays draft. No deployment, merge, migration application or real-business mutation.

## Root causes and changes

- Step 5: an uncontained native switch participated directly in row layout, and toggling opened a large inline editor. A centered fixed-width wrapper preserves intrinsic switch sizing and 44pt targets. Toggling only changes working state. Hours open a dedicated day modal with HH:mm controls, native pickers, breaks and copy actions. Apply returns to the week draft without a server write; the existing atomic batch, extended-hours authorization, booking conflicts, leave, recovery and independent weeks remain intact. Unsaved/unconfigured schedules remain distinct.
- Step 4: a single “This is me” chip obscured owner versus employee association. Explicit radios default to employee, explain an existing active owner link, reuse an inactive linked profile and keep saved links read-only. Domain guards reject duplicate/new unauthorized owner links. Saved rows show actual association, never a fabricated account or invitation.
- Step 2: read-only `information_schema` inspection confirms installed `locations.latitude` and `longitude` are `numeric(9,6)`. RPC JSON projections return numbers. Exact comparison with full-precision GPS values falsely rejected a successful save. Prepare and confirmation now use the same six-decimal rounding, including negative ties; missing, null and genuinely different coordinates still fail. Detected/manual fields and latest edits remain protected.
- Step 7: an empty `EXPO_PUBLIC_SITE_URL` makes the authenticated media API unavailable; the former catch-all incorrectly called this a file-format error. Configuration, decoding/conversion, size, network, authorization and server-confirmation failures are distinct. Selection is previewed before upload, retained for retry, and can be discarded. Optional photo state does not become a mandatory draft; the review footer names and links the actual unsaved required stages.
- Photos: the shared logo/professional selector decodes and resizes, compresses JPEG and preserves PNG output, accepts supported iPhone HEIC/HEIF via compatible selection/native decoding, and sends actual JPEG/PNG bytes with matching extensions. Original safety bounds are 40 MiB/120 MP; optimized output remains within the existing 5 MiB server limit. Server pixel decoding, MIME checks, metadata removal and private Storage remain unchanged. The only application dependency added is pinned SDK-compatible `expo-image-manipulator@58.0.16`, needed for real conversion/resizing.

Professional selection is circular during creation and editing. Saving a new professional resolves its authoritative ID before attaching its selected photo. Optional upload failure preserves that selection and does not undo the required record or block skipping. Each professional replaces/removes only their own attachment. Mobile/web team and booking displays use the association and fall back to initials. Published-photo changes still require the existing unpublish/edit/moderation process.

## Manual migration gate — execution order

Only this new proposal is required, **once**, on the designated development project:

1. [`supabase/proposals/20261222120000_professional_profile_photos.sql`](../supabase/proposals/20261222120000_professional_profile_photos.sql)

Run the entire transaction in the Supabase SQL editor only after your review. Do not replay older migrations, the unrelated optional-description proposal, or a migration-history repair. This proposal is deliberately outside the automatically applied migrations directory. It adds a composite tenant/staff FK, one-photo-per-professional index, constrained photo type, service-only reservation/commit RPCs and staff-aware media projection/delivery. It does not update existing business records. The existing live owner/session/privacy-deletion guard, private bucket/RLS, approval decisions and queued cleanup are reused; the guard is not replaced.

Offline validation: PostgreSQL parser `pglast 8.9` (isolated under ignored `.tools/sql-validation`, not an application dependency) parsed all 15 statements and every SQL/PL/pgSQL function body. Read-only inspection confirmed the installed constraint name and projection/delivery bodies match the source being extended. This is syntax/review validation; it does not establish installed-schema compatibility or hosted RLS/Storage acceptance.

Before application, photo RPC absence returns `SCHEMA_REQUIRED`; ordinary setup and optional logo skipping remain usable. **Dependent hosted acceptance tests are paused until you explicitly confirm manual application.** After confirmation, acceptance must use authorized synthetic fixtures, cover tenant/session/revocation/moderation, independent owner/employee replacement/removal, cleanup and authoritative reload, and leave existing business records untouched. No such hosted test was run here.

## Verification

Local `npm run verify` passed: lint/typechecks, **436 shared tests**, **203 native tests**, Next plus Android/iOS/web exports, SDK compatibility and **Expo Doctor 20/20**. The full local browser run passed 105 other cases; the new mobile photo case passed its focused rerun after covering explicit staff selection and keeping the chosen photo visible in the calendar. The final complete 106-case CI result and exact head/run links are recorded on [PR #24](https://github.com/pavlospetrides/AppointoSaaS/pull/24) and its [checks](https://github.com/pavlospetrides/AppointoSaaS/pull/24/checks). No assertions were weakened or checks suppressed. Existing schedule/card fixtures were adapted to the native switch, SafeAreaProvider and shared photo selector.

Coverage includes GPS precision/manual/null/mismatch, native callbacks and Apply/Continue, independent weeks and booking protections, owner radios/duplicate prevention, converted HEIC/PNG/oversize/unsupported sources, missing origin, photo confirmation/retry, authorization/schema failures, and photo display in web/mobile public profiles and booking. “Any available staff” never displays a fabricated assigned professional. Automated fixtures are not physical-iPhone or real-HEIC/Storage acceptance.

## CI synchronization follow-up

`df192e6` push CI #153 passed all 106 browser tests. PR CI #154 exposed three intermittent Home/Explore test races across two attempts, while verify and the new photo cases passed. The approved follow-up changes only test synchronization: wait for completed Back navigation and the focused search control before typing; hold a pagination fixture response so automatic FlatList paging cannot remove its manual button before the test click; and scroll the actual virtualized Home feed row before its footer, rather than treating a visible header carousel as list-layout readiness. All existing content, request-count, stale-response, pagination, deduplication and retry assertions remain. No production Home/Explore code, timeouts, retry settings or CI configuration changed. The three cases passed 9/9 focused repeat executions (three each), plus targeted ESLint. Final-head results are linked on PR #24.

## Physical iPhone retest

Use the existing pinned-toolchain [PowerShell instructions](PR24_SDK_CI.md#exact-powershell-commands--physical-iphone). Core setup can be tested with `EXPO_PUBLIC_SITE_URL=''`; upload unavailability is then expected and clearly explained. Actual uploads require an existing approved reachable HTTPS API origin; none is created or deployed here. Restart Metro after changing this variable:

```powershell
Set-Location 'C:\Users\Pavlos\Documents\appointoSaaS\AppointoSaaS'
$env:PATH = "$PWD\.tools\node-v24.22.3-win-x64;$env:PATH"
npm ci
if ($LASTEXITCODE -ne 0) { throw 'Installation failed' }
$env:EXPO_PUBLIC_SITE_URL = Read-Host 'Existing approved HTTPS API origin, or Enter to skip uploads'
node scripts/start-onboarding-iphone.ts --check
if ($LASTEXITCODE -ne 0) { throw 'Configuration check failed' }
node scripts/start-onboarding-iphone.ts
```

On SDK-compatible Expo Go and the same Wi-Fi, retest switch alignment at larger text sizes, long professional names, each native picker, breaks/overnight/day-off/copy, Apply then immediate Continue across three independent weeks, owner versus employee, GPS Save/Continue and reload, missing-origin skip, actual HEIC orientation/conversion, optional logo discard/submission, and each professional's independent photo upload/replacement/removal after manual SQL confirmation. Record iPhone/iOS/Expo Go versions. Physical acceptance remains pending.

Skills used: Systematic Debugging (trace reported failures), Expo Native UI (native controls/media), Supabase PostgreSQL Best Practices (tenant FK, constrained RPCs and retained RLS), Verification Before Completion (actual check evidence). No unrelated skill or integration was used.
