# D0.2.2 phone acceptance

**20 December installed update:** the approved extended-hours objects are installed and verified read-only. The recorded36 real HTTP/hosted UI checks passed, including Step5→6 and card persistence; physical iPhone acceptance is still required. [Installed evidence and approval-gated history-only proposal](D022_INSTALLED_EXTENDED.md). Do not replay migration SQL to repair the missing history entry. PR23 stays draft; the earlier installation-approval note below is historical.

**15 December release blocker:** extended hours need a new, separately approved migration before installed-transport/iPhone acceptance can pass. See [critical Step 5 report, checksum and rollback evidence](D022_CRITICAL_STEP5.md). Earlier inside-hours browser checks do not prove this scenario. After approved installation, use the latest PR23 bundle: enter Maria09:00–17:00, Giorgos09:00–19:00 and Kostas10:00–16:00 against normal Monday09:00–17:00; explicitly approve Giorgos's extended customer bookings, press Save & Continue once, verify all authoritative rows and automatic Step6, then Back and Continue again. Repeat rejection/network recovery while checking preserved inputs and exact errors. Physical acceptance remains pending; keep PR23 draft.

PR23 remains draft. These are instructions for founder execution, not evidence that a phone was tested. Hosted verification and screenshots are in [D022_FINAL_HOSTED](D022_FINAL_HOSTED.md).

Worktree: `C:\Users\Pavlos\Documents\appointoSaaS\AppointoSaaS\.tools\d022-onboarding`

Branch: `fix/d022-professional-onboarding-ux`. Use the latest PR23 commit. Node24.22.3/npm11.19.1 are pinned. Dependencies are already installed in this worktree; on a fresh checkout run `npm ci` first. Leave `GOOGLE_GEOCODING_API_KEY` unset. Keep the existing ignored Supabase environment bound to `pdraombytacqqseueuvf`.

## Android over USB: local API and Expo Go

This avoids exposing the API publicly and keeps its URL at an allowed loopback address. Install an Expo Go version supporting SDK58, enable USB debugging, connect the phone and authorize this computer. Android SDK Platform-Tools/ADB is required; `adb` was not on this environment's PATH during verification. The commands below use the standard SDK installation path; adjust only `$rantelioAdb` if your SDK is elsewhere.

Terminal1 — local web/API:

```powershell
Set-Location 'C:\Users\Pavlos\Documents\appointoSaaS\AppointoSaaS\.tools\d022-onboarding'
$env:PATH = 'C:\Users\Pavlos\Documents\appointoSaaS\AppointoSaaS\.tools\node-v24.22.3-win-x64;' + $env:PATH
$env:NEXT_PUBLIC_SITE_URL = 'http://localhost:3101'
npm run dev --workspace=@rantelio/web -- --port 3101
```

Terminal2 — phone port forwarding and Metro (8183 avoids the existing main-worktree8081 server):

```powershell
Set-Location 'C:\Users\Pavlos\Documents\appointoSaaS\AppointoSaaS\.tools\d022-onboarding'
$env:PATH = 'C:\Users\Pavlos\Documents\appointoSaaS\AppointoSaaS\.tools\node-v24.22.3-win-x64;' + $env:PATH
$rantelioAdb = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
if (!(Test-Path -LiteralPath $rantelioAdb)) { throw 'Install Android SDK Platform-Tools or correct $rantelioAdb.' }
& $rantelioAdb devices
& $rantelioAdb reverse tcp:3101 tcp:3101
& $rantelioAdb reverse tcp:8183 tcp:8183
$env:EXPO_PUBLIC_SITE_URL = 'http://localhost:3101'
npm exec --workspace=@rantelio/mobile -- expo start --localhost --port 8183 --clear --go
```

Open `exp://127.0.0.1:8183` in Expo Go on the USB-connected Android phone. Alternatively, in a third terminal after Metro starts:

```powershell
$rantelioAdb = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
& $rantelioAdb shell am start -a android.intent.action.VIEW -d 'exp://127.0.0.1:8183'
```

Use a founder-controlled account; do not reuse the deleted hosted-test accounts. If several devices are connected, select the intended device using ADB's `-s SERIAL` option for every command.

## iPhone or wireless LAN

Use the same worktree and pinned Node. For the complete flow, the phone needs a reachable, trusted HTTPS development web/API origin for private logo uploads/downloads. `localhost:3101` on an iPhone points at the phone. The existing URL guard intentionally rejects plain HTTP LAN addresses; the Expo Metro tunnel does not tunnel the separate Next API.

Once the founder supplies an existing approved HTTPS development API origin, run:

```powershell
Set-Location 'C:\Users\Pavlos\Documents\appointoSaaS\AppointoSaaS\.tools\d022-onboarding'
$env:PATH = 'C:\Users\Pavlos\Documents\appointoSaaS\AppointoSaaS\.tools\node-v24.22.3-win-x64;' + $env:PATH
$env:EXPO_PUBLIC_SITE_URL = Read-Host 'Existing approved HTTPS development web/API origin'
if ([uri]::new($env:EXPO_PUBLIC_SITE_URL).Scheme -ne 'https') { throw 'Use an approved HTTPS origin.' }
npm exec --workspace=@rantelio/mobile -- expo start --lan --port 8183 --clear --go
```

Connect the phone and computer to the same Wi-Fi and scan Metro's QR code with Expo Go. Allow the local development connection through the private-network firewall if prompted. This task did not provision an HTTPS origin or start a public tunnel/deployment. Without that API connection, Supabase-backed setup can be explored, but iPhone/private-media acceptance is incomplete. Native OS geocoding does not require the disabled Google web key.

## Native development build requirements

Expo Go is a smoke-test option only when its SDK58 binary contains every required module. Complete branded native acceptance needs a matching development binary containing Expo58.1.3, React Native0.88.2, `@expo/ui`58.1.2, `react-native-webview`14.0.1, `expo-location`58.0.24 and `expo-image-picker`58.0.10, plus the existing app plugins and `rantelio-dev` scheme. Rebuild an older binary after adding these native packages or changing permissions/plugins; restarting Metro cannot update native code.

The binary must include foreground-only location permission and the photo-library permission configuration in `apps/mobile/app.json`. No background tracking, camera or microphone permission was added by this feature. Test the iOS wheel/Android dialog, OS image chooser and bundled native WebView lanyard in that binary.

This branch has no `expo-dev-client` dependency, EAS build profile or configured native application identifiers. Preparing a custom development client therefore also requires compatible dev-client configuration, founder-selected identifiers and device signing. Android local builds require the matching Android toolchain; iOS local builds require a Mac/Xcode and valid device signing. Windows cannot produce a local iOS binary. No cloud build, TestFlight submission, app distribution or Stage1.8 configuration was started here.

When a matching development client is already installed/configured, replace `--go` with `--dev-client` in the Metro command. Follow [Expo's development-build guide](https://docs.expo.dev/develop/development-builds/introduction/) for the separate build setup; do not treat successful JS exports as a native binary or device pass.

## Founder checklist — not executed

1. Sign up/verify or recover an existing professional account. Save & Exit, kill/reopen the app, logout/login and confirm resume. Interrupt a schedule save and recover it in Step5 without duplicate records.
2. Enter an address manually. On native, test GPS permission grant/denial, OS address correction and unavailable location. Web Google geocoding should remain unavailable until an approved key is configured; manual entry must work.
3. Add two services, edit one and Continue once. Create solo, then team profiles; confirm saved lists, assignments and no extra sign-in accounts.
4. Use native pickers for days off, split/overnight shifts, two breaks, week/day copying and individual schedules. Add full/multiple/partial-day and individual leave. Check booking exclusions and explicit refusal of a conflicting confirmed-booking edit.
5. Upload/replace/remove a supported logo. Drag/swing/flip the full native lanyard, change all four colors, restart and verify server persistence. Edit business metadata and revisit. Test background/foreground, reduced motion, narrow widths, English/Greek and both themes.
6. Review all seven steps, submit without an optional logo/card customization and confirm pending approval rather than publication or verification. Record the device, OS, binary/build and any failed scenario before founder acceptance.

## Retest the Step5 and card corrections

Use this exact worktree and the latest draft PR23 branch above. These fixes add no native packages: reload a matching SDK58 Expo Go/development binary after restarting Metro with `--clear`. A stale JS session is not an acceptance test of the new revision.

For Step5-only testing on the same Wi-Fi network:

```powershell
Set-Location 'C:\Users\Pavlos\Documents\appointoSaaS\AppointoSaaS\.tools\d022-onboarding'
$env:PATH = 'C:\Users\Pavlos\Documents\appointoSaaS\AppointoSaaS\.tools\node-v24.22.3-win-x64;' + $env:PATH
npm exec --workspace=@rantelio/mobile -- expo start --lan --port 8183 --clear --go
```

Scan this worktree's QR code with the iPhone. The schedule RPCs use Supabase directly; full private-logo and web-management testing still needs the approved reachable HTTPS API origin described above. Desktop `localhost` is not reachable as desktop localhost from an iPhone. Google Geocoding stays disabled.

- [ ] Give two professionals different working weeks/breaks. Switch repeatedly; each week must remain unchanged.
- [ ] Press only Save & continue once. It must open Step6. Back/reload/restart must retain every professional's exact hours.
- [ ] With an incomplete/invalid professional, Continue must name the person/day; Save & exit should retain partial progress.
- [ ] Open the card cold and reopen it warm. Collect the development-only `Card timing` line/Metro timing entries. They report stage timing, not a pre-asserted target.
- [ ] Switch Light/Dark while the card is open. The surroundings must match the app; the four saved card colors must remain identical after restart.
- [ ] Confirm the optional logo, original rope/buckle/ring, dragging, swinging, flipping and background/foreground/reduced-motion behavior on the iPhone.

The founder reported the original device failures. The agent's corrected-code verification is component/Expo-browser/hosted only; physical iPhone acceptance remains unchecked. See [exact results and timing limitations](D022_PHONE_BLOCKERS.md).
