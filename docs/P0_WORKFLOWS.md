# P0 workflow remediation — 2026-12-28

Status: local fixes verified below; physical iPhone acceptance remains OPEN. PR #24 was inspected and remains draft. No migration, push, merge or deployment. Progress stays 18/21; Stage 1.8 and the separate P0 double-booking investigation remain open. Existing Calendar, date/time, receipt design and photo remediation are preserved.

## Confirmed failure paths

- Business hub editing links targeted onboarding steps, so saving existing hours advanced the wizard. Both hubs now target dedicated editors for profile/location, services, professionals, schedules/exceptions, photos and booking settings. Only explicit draft setup resumes onboarding.
- Web auth refresh cleared verified access on transient transport/server errors. It now retains that access until an authoritative rejection; server authorization remains enforced. Native workspace refresh depended on a changing membership object and could reinitialize on same-actor refresh; it now depends on role identity.
- Management outcome inspection could repeatedly invoke completion. A synchronous command lock and immutable outcome notification guard prevent duplicate execution. Customer completion could navigate after blur/account change; actor, focus and navigation guards reject late completion. Neither confirmation flow writes account mode.
- Confirmation loading depended on storage/lazy animation paths without a bounded claim. Static authoritative details now remain readable during loading, rejection, stalled storage or renderer failure. Manual bookings use the existing printer with business context and a business-calendar return; customer receipts return to appointments. Manual readback failure shows the recorded reference and retry/calendar controls, without presenting the booking form again.

These are confirmed code/test failure paths, not proof of the exact intermittent black-screen trigger on the user's iPhone. That device reproduction is still required.

## Persistence and navigation

Initial onboarding retains Save & Continue and verified readback. Settings saves verify the persisted operation/profile before success and return to a validated originating settings route. Failed writes or mismatched readback retain edited values and stay in the editor. Return URLs cannot select another tenant or an external origin. Published-business capabilities and moderation are unchanged.

Receipt renderers retain the supplied design. The static renderer is independent of the lazy printer, avoiding a circular loading dependency. Print-once claims are scoped to actor, appointment and business where applicable. Existing durable booking intent/recovery remains authoritative; guards supplement it rather than replacing transactional conflict protection.

## Actual verification

- Shared/tool Vitest: **495 tests passed**.
- Native Jest: **283 tests / 47 suites passed**, verified runner exit 0.
- Selected browser regression: **36 passed** across web and Expo browser preview. Includes successful/failed/readback-mismatch saves, reload persistence, transient session refresh, manual receipt/calendar return, customer receipts, repeated navigation and existing slow/stalled/unsupported-animation fallbacks.
- Mobile/web/tools TypeScript, changed-file ESLint, web and isolated media Next builds passed.
- Real hosted authenticated JPEG/PNG media acceptance: **12 checks passed**, no mocked responses. Concurrent POSTs and replay used one attachment and one private object per ID; exact bytes/readback/removal and isolated-fixture cleanup verified. `.tools/ilocal-device-trace-results.json` explicitly records `physicalDevice: false`.
- Physical iPhone workflow, original HEIC, persistence and animation acceptance: **NOT VERIFIED**. Current dev diagnostics marker: `device-trace-4`. No new marked native request was present in the inspected runtime log.

Browser/component fixtures are synthetic and do not establish native animation or real-device connectivity. Existing moderation-specific device acceptance remains open.

## Exact PowerShell commands

Run from the inner repository `<repository-root>`:

```powershell
$env:PATH = "$PWD\.tools\node-v24.22.3-win-x64;$env:PATH"
node node_modules/vitest/vitest.mjs run
Push-Location apps/mobile
try { node ../../node_modules/jest/bin/jest.js --runInBand --silent } finally { Pop-Location }
node node_modules/typescript/bin/tsc -p apps/mobile/tsconfig.json --noEmit
node node_modules/typescript/bin/tsc -p apps/web/tsconfig.json --noEmit
node node_modules/typescript/bin/tsc -p tsconfig.tools.json --noEmit
node node_modules/@playwright/test/cli.js test tests/e2e/workflow-regressions.spec.ts tests/e2e/business-timeline.spec.ts tests/e2e/customer-booking-web.spec.ts tests/e2e/customer-booking-mobile.spec.ts tests/e2e/business-web.spec.ts tests/e2e/business-mobile.spec.ts tests/e2e/workspace-mobile.spec.ts --project=web --project=mobile-preview --reporter=list
node scripts/ilocal-device-trace.ts --smoke
```

Services are already running. For a subsequent clean start, this single command starts the media API and Expo, clears Metro cache and verifies readiness/bundle configuration:

```powershell
.\scripts\start-iphone.ps1
```

Do not launch a duplicate while they are running. Read the current connection and health without exposing credentials:

```powershell
$dev = Get-Content .tools/ilocal-device-trace.json | ConvertFrom-Json
$dev | Select-Object ready, expoUrl, origin, validUntil
Invoke-RestMethod ($dev.origin + '/__acceptance')
```

At verification, Expo URL was `exp://<LAN_IP>:8183`; QR (local artifact excluded from GitHub). The HTTPS hostname can rotate; native media discovery reads the verified current lease. The QR requires the same Wi-Fi and may change if Windows changes LAN address. Development tunnel/discovery is never a production dependency; see [media architecture and remaining gates](P0_PHOTO_UPLOADS.md).

Physical acceptance: force-close Expo Go, scan the current QR, save hours and reopen, confirm manual booking remains in business/calendar, confirm customer booking remains in appointments, and test photo upload/cancel/retry/restart. Correlate any failure stage/status/code with the live sanitized logs before declaring completion.

Skills used: systematic-debugging for tracing shared failure paths; verification-before-completion for evidence and explicit device limits.
