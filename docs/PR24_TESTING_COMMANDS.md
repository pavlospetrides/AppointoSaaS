# PR24 manual SQL and physical iPhone commands

2026-12-24. Use only development project **rantelio / pdraombytacqqseueuvf**. PR24 stays draft. These commands do not install SQL, merge or deploy. Do not replay older professional-photo/extended-hours migrations to repair ledger drift.

## Manual SQL installation order

Run the complete contents of each file, one at a time in the pinned project's Supabase SQL Editor. Stop on any error and report it; do not run a partially selected fragment.

1. `supabase/proposals/onboarding-optional-description.sql` — SHA256 `768be18addd6759055bd492b8cd83fda909a9db33a24fefb9daebff7285d978d`.
2. `supabase/proposals/published-business-updates.sql` — SHA256 `a936f5b671fa441fd18959e32391c43771135ef4ac70d6ada7c85cd46efca0c5`.
3. `supabase/proposals/restrict-event-trigger-execution.sql` — SHA256 `bf6f63860f12692199a2e865ce8621356d506c62ac2f254d9d6cfff9827a09e6` (independent least-privilege hardening).

All are transaction-wrapped and remain **uninstalled**. The first two passed16 rollback assertions; the third passed4. Confirm manual completion before installed capability/type/ACL/advisor checks and authenticated published-update acceptance. Auth/mode/appearance/keyboard fixes need no migration; published profile/photo editing still needs files1–2. Leaked-password protection is an Auth setting requiring a paid plan, not SQL.

```powershell
Set-Location 'C:\Users\Pavlos\Documents\appointoSaaS\AppointoSaaS'
Get-FileHash -Algorithm SHA256 'supabase/proposals/onboarding-optional-description.sql','supabase/proposals/published-business-updates.sql','supabase/proposals/restrict-event-trigger-execution.sql'
# Copy file 1, paste/run manually in the pinned project's SQL Editor:
Get-Content -Raw 'supabase/proposals/onboarding-optional-description.sql' | Set-Clipboard
# After file 1 succeeds, copy/paste/run file 2:
Get-Content -Raw 'supabase/proposals/published-business-updates.sql' | Set-Clipboard
# After file 2 succeeds, copy/paste/run file 3:
Get-Content -Raw 'supabase/proposals/restrict-event-trigger-execution.sql' | Set-Clipboard
```

## iPhone launch

Stop previous acceptance/Expo processes using Ctrl+C in their own terminals first. Use a compatible Expo Go on a physical iPhone and the same trusted Wi-Fi. Windows/browser/component tests are not physical iPhone evidence. Keep both terminals open. No test-account preparation is required: use an existing development owner account.

Terminal 1 (pinned runtime; temporary **media-only** HTTPS API, not a deployment):

```powershell
Set-Location 'C:\Users\Pavlos\Documents\appointoSaaS\AppointoSaaS'
$env:PATH = (Resolve-Path '.tools/node-v24.22.3-win-x64').Path + ';' + $env:PATH
node --version
npm.cmd --version
# Expected v24.22.3 / 11.19.1. After pulling updated dependencies, run npm.cmd ci once.
node scripts/start-iphone-media-api.ts
```

Terminal 2 (wait for terminal1 to print its HTTPS origin):

```powershell
Set-Location 'C:\Users\Pavlos\Documents\appointoSaaS\AppointoSaaS'
$env:PATH = (Resolve-Path '.tools/node-v24.22.3-win-x64').Path + ';' + $env:PATH
$api = Get-Content '.tools/iphone-media-origin.json' -Raw | ConvertFrom-Json
$env:EXPO_PUBLIC_SITE_URL = $api.origin
$env:EXPO_PUBLIC_DIAGNOSTICS_ENABLED = 'true'
Invoke-RestMethod ($api.origin + '/__acceptance')
node scripts/start-onboarding-iphone.ts --check --require-media
node scripts/start-onboarding-iphone.ts --require-media
```

Scan the LAN QR. The launcher uses port8183; if occupied, stop the previous launcher rather than an unrelated server. Media API paths remain authenticated/owner-authorized and media-only; all ordinary business workspace operations use native screens/protected RPCs. The temporary origin is development tooling, not a permanent production API endpoint.

Diagnostics contain a bounded metadata ring: event/result, request/actor generations, membership counts, mode and fixed redirect reasons. No tokens, IDs, credentials, form text, invite/recovery secrets or raw error bodies. Share only this sanitized diagnostic output.

After testing: Ctrl+C in terminal2, then terminal1, and remove the diagnostics environment flag before a normal launch:

```powershell
Remove-Item Env:EXPO_PUBLIC_DIAGNOSTICS_ENABLED -ErrorAction SilentlyContinue
```

## Additional physical acceptance — all unchecked

- [ ] Record model/iOS/Expo Go version, app commit, language, appearance, time and result. Sign in as owner; use at least two businesses/accounts.
- [ ] Business Mode: navigate dashboard/team/editors; enter unsaved profile/schedule values. Background/foreground, toggle airplane mode, recover networking and restart. No unsolicited customer redirect/logout; input remains. Retry produces authoritative data.
- [ ] Explicit Customer Home clears business Back history and stays selected after restart; returning intentionally to a workspace selects Business Mode. Switch accounts during pending mode reads/writes; no old redirect or selected business leaks.
- [ ] Genuine sign-out, unrecoverable expiry, revoked session and revoked membership still deny access immediately. Protected writes fail against the live backend while unauthorized; offline retained presentation is not permission.
- [ ] Test signup/email delivery, PKCE/OTP recovery, invitations and update-password. Ordinary sign-in clears prior recovery proof; token refresh preserves the valid flow.
- [ ] Select Light, Dark and System in Settings; change OS appearance only with System selected. Navigate/restart/login/switch accounts/offline retry. No stale server overwrite. Check headers/status/tab bars, modals, sheets, fields and native date/time dialogs. Card custom colors remain independent.
- [ ] Email switch persists and reloads. Push control explains unsupported Expo Go/builds; on a configured physical build, deny and grant permission, disable the setting, and verify device registration/removal. Do not infer delivered notifications from a saved preference.
- [ ] Account name/city save on field completion; failed save retains entries and reports pending retry. Privacy/deletion remain confirmation-protected; sign-out is separate and confirmed.
- [ ] Focus the lowest field in every row of the [input audit](PR24_NATIVE_STABILITY.md), including all seven onboarding stages, Settings account details, auth, service/professional forms, schedules/leave, booking/cancellation, reviews/support and filter sheet. Type multiline/large text, move the cursor, trigger errors, rotate and switch keyboard types. Text/cursor/error and Save/Continue/Apply remain reachable without unnecessary dismissal or double padding.
- [ ] Repeat keyboard tests on Android with its resized viewport; iPhone results do not prove Android behavior.
- [ ] Re-run the [complete native workspace/receipt/product checklist](PR24_NATIVE_RECEIPT_ACCEPTANCE.md), including HEIC, actual persistence, booking races, reduced motion, haptics, teardown and light/dark large-text accessibility.

Mark only observed device results. Permanent API/native distribution, manual SQL/installed acceptance, unresolved upstream security gates and physical acceptance remain release gates.
