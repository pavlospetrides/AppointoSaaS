# PR #24 — Expo compatibility and CI follow-up

This continues the existing draft [PR #24](https://github.com/pavlospetrides/AppointoSaaS/pull/24). No SQL migration/application/history repair, real-business mutation, merge or deployment is part of this follow-up. The seven onboarding screens and their persistence, navigation, receipt recovery and booking protections remain in scope for regression verification.

## Failed run #150

[Run #150](https://github.com/pavlospetrides/AppointoSaaS/actions/runs/50715554133), job `156495764126`, failed in `npm run verify` at `expo install --check`. Lint, TypeScript, unit/native tests and builds had already passed. The notification-worker check, Chromium installation and browser regressions were skipped by GitHub after that failure; run #150 is not browser-test evidence.

The same version check failed locally before changes. The compatible versions required by the SDK map are pinned exactly:

| Package | Previous | Compatible update |
|---|---|---|
| `expo` | 58.1.3 | 58.1.4 |
| `@expo/ui` | 58.1.2 | 58.2.0 |
| `expo-router` | 58.1.0 | 58.1.1 |
| `expo-notifications` | 58.1.11 | 58.1.12 |
| `jest-expo` | 58.0.16 | 58.0.17 |

The package lock records their required transitive dependencies. No framework-major upgrade, unrelated direct dependency update, SDK-check exclusion or reduced test assertion is intended. This uses Expo's [dependency-alignment guidance](https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough/).

## Verification

Fresh pinned-toolchain `npm ci` and `npm run verify` passed: lint, TypeScript, 430 shared tests, 194 native tests, Next and Android/iOS/web exports, SDK dependency alignment and Expo Doctor **20/20**. The full `npm run test:e2e` suite passed **104/104** in 5.1 minutes against local HTTP fixtures. The iPhone launcher's read-only `--check` passed. No test assertions, CI settings, application screens or SQL were changed in this follow-up.

Final-head GitHub run links and conclusions are recorded in [PR #24](https://github.com/pavlospetrides/AppointoSaaS/pull/24); see its [checks](https://github.com/pavlospetrides/AppointoSaaS/pull/24/checks) for the complete Deno, verify and browser jobs. Physical-iPhone execution remains required and is not claimed by these automated results. Existing hosted persistence evidence is historical and was not rerun here.

## Exact PowerShell commands — physical iPhone

Run from the existing repository. The untracked skill files are preserved. These commands do not apply SQL or call a database mutation:

```powershell
Set-Location 'C:\Users\Pavlos\Documents\appointoSaaS\AppointoSaaS'
git switch fix/onboarding-saves-redesign
git pull --ff-only origin fix/onboarding-saves-redesign
$env:PATH = "$PWD\.tools\node-v24.22.3-win-x64;$env:PATH"
node --version
npm --version
npm ci
if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed.' }
npm run check:mobile
if ($LASTEXITCODE -ne 0) { throw 'Expo SDK compatibility check failed.' }
npm run doctor:mobile
if ($LASTEXITCODE -ne 0) { throw 'Expo Doctor did not pass.' }

# Core Supabase onboarding: skip optional web media/preview initially.
$env:EXPO_PUBLIC_SITE_URL = ''
node scripts/start-onboarding-iphone.ts --check
if ($LASTEXITCODE -ne 0) { throw 'Development configuration check failed.' }
node scripts/start-onboarding-iphone.ts
```

Expected tooling is Node **24.22.3**, npm **11.19.1**. On a fresh checkout without the existing ignored `.tools` runtime, install those pinned versions first; the PATH line selects the runtime already available in this workspace.

The launcher reads the existing ignored development configuration, checks the designated Supabase URL and public client key, and passes only the selected public values to Expo. It never prints keys, connects to Postgres, applies SQL, creates accounts or changes business records. Do not copy a secret/service-role key into any `EXPO_PUBLIC_*` setting.

Connect the computer and iPhone to the same Wi-Fi, allow the private-network connection through Windows Firewall if prompted, update Expo Go to a build supporting SDK 58 and scan the port-8183 QR code using the iPhone camera. Stop Metro with Ctrl+C. The launcher explicitly uses `--lan --port 8183 --clear --go`.

For optional private logo upload and web preview, stop Metro and use an **existing approved HTTPS API origin**:

```powershell
$env:EXPO_PUBLIC_SITE_URL = Read-Host 'Existing approved HTTPS web/API origin'
node scripts/start-onboarding-iphone.ts --check
if ($LASTEXITCODE -ne 0) { throw 'Use an approved HTTPS origin.' }
node scripts/start-onboarding-iphone.ts
```

An iPhone's `localhost` refers to the phone. Metro's LAN address does not provide the separate private media API. No tunnel, HTTPS origin, native binary or deployment is created by these commands. An older custom development binary needs a separately prepared matching native rebuild; restarting Metro cannot update bundled native modules. This task does not add a dev-client dependency, signing configuration, EAS build or TestFlight release.

On the phone, use the [twelve-point acceptance checklist](ONBOARDING_SAVE_REDESIGN.md#physical-iphone-checklist--founder-execution-required): first-press saves with the keyboard open, restart recovery, valid public slug/website persistence, three independent schedules and owner-approved extensions, booking settings, exact missing-field navigation, and confirmed `pending` submission. Record the device, iOS and Expo Go/build version. Automated checks and browser screenshots do not establish physical-device acceptance.

Skills: Systematic Debugging for the failed CI trace; Expo Upgrade for compatible version alignment; Verification Before Completion for local/full-CI evidence. Existing native/Router APIs and official Expo guidance are reused; no unrelated skill workflow or integration is required.
