# Cover selection and shared feedback — 2026-12-28

Local fixes verified below. Physical logo upload/persistence is confirmed; marker8 cover/onboarding/professional device acceptance remains OPEN. PR24 stays draft. No migrations, push, merge, deployment or stage advancement (18/21). Calendar/date/time/receipt work and the separate P0 double-booking investigation remain preserved.

## Picker failure paths and fix

The previous Choose handler awaited pending-upload recovery/readback and threw `PENDING` before calling the system picker when an earlier upload remained unresolved. Live logs contained repeated `checking / PENDING` entries. The old cover upload had timed out before reaching Next, leaving exactly such a recovery journal. This path is reproduced independently for logo, cover, onboarding and professional fields in regression tests.

Two additional confirmed code paths interfered with continuation: all iOS inactive transitions cancelled picker work, and the dedicated Photos editor navigated away after each successful photo. Opening a native picker/permission surface can make the app inactive; this is distinct from abandoning a network operation.

- Pickers now open before any upload recovery or network read. Selection locks are per field; completed logo work does not disable cover selection.
- iOS inactive/picker transitions do not cancel the picker. Background cancellation still bounds network/conversion work. Cancel, timeout, unmount and conversion failures retain cleanup guarantees.
- Preview images do not intercept touches; preview buttons expose disabled/busy accessibility state and a minimum touch size. Safe diagnostics identify field kind and photo/form/eligibility locks.
- Permission/presentation failures get specific feedback; native permission failures offer device Settings. No broad photo-library permission request or validation bypass was added.
- Late journal restoration cannot overwrite a newer selection. An unresolved old intent stays separate from a chosen replacement: explicit **Retry previous upload** reuses its original ID, verifies attachment and retains the replacement for its own subsequent Save. Choosing never silently uploads the old photo or deletes its journal. Success for recovery is distinguished from saving the replacement.
- The Photos editor remains open until **Done**, allowing logo then cover. Done is navigation only and does not fabricate a saved result. Other verified settings Save/return behavior remains intact.

## Shared feedback

`packages/api-client/src/feedback.ts` and `feedback-react.tsx` provide one notification lifecycle/event contract. Web/native renderers use their platform primitives and existing theme tokens. The existing inbox-notification SDK is preserved unchanged; toast feedback uses separate exports.

Confirmed successes show a small animated toast for three seconds. Greek/English, light/dark, reduced motion, queued iOS screen-reader announcements, live regions, 44px controls and pointer passthrough are supported. Focus and navigation are not delayed. The root provider keeps success across navigation, clears old-account feedback, deduplicates immutable replay results and disposes timers. Events have no server-side replay buffer or shared user state.

| Write path | Confirmation before feedback |
|---|---|
| Native photos, including professional/onboarding | Authoritative matching attachment ID/kind/staff; removal verifies absence |
| Web photo editors | Authoritative media association/absence |
| Hours, services, professionals, booking settings | Existing operation receipt + exact workspace readback assertions |
| Business details/location and publication request | Profile value match / authoritative publication state |
| Native preferences | Confirmed canonical readback and secure local persistence; boot/read refresh does not toast |
| Booking creation/changes and manual management | Typed committed result or recorded recovery outcome; immutable result deduplication |
| Favorites, reviews/responses, customer requests | Validated transactional accepted acknowledgement |
| Cards, moderation and privacy actions | Confirmed server acknowledgement/readback at existing mutation handlers; request feedback does not claim delivery, approval or completed deletion |

Failures retain existing field-level details/drafts and expose manual retry where applicable. Error toasts remain actionable until dismissal/navigation; cancelling a photo does not produce a false save success. Raw server errors, credentials and photo bytes are never notification text. Existing auth-specific verification/recovery messages remain in their security flows.

## Actual verification

- Shared suite: **513 tests / 71 files passed**.
- Full native suite: **303 tests / 48 suites passed**, verified exit0. Covers four picker entry points, logo→cover independence, unresolved recovery, picker cancellation/inactive transitions, permission denial, late journal races and no success on an unconfirmed HTTP201.
- Selected browser regression: **41 passed**, exit0. Includes both booking flows/receipt fallbacks, Calendar preservation, save/readback failure, explicit retry, navigation, Greek/English and light/dark feedback, reduced motion and dismissal.
- Mobile/web/tools TypeScript, changed-source ESLint, isolated Next production build and live iOS bundle passed. UI review: no findings in both toast renderers.
- Greek dark toast at320px (local artifact excluded from GitHub).
- **Actual iPhone logo:** trace `local-device-trace`, native PNG591,640 bytes, HTTP201, then owner attachment readback. Later read-only Cloud SQL confirms the normalized532,208-byte object still exists in the private bucket with matching stored size and `approved:false`; no moderation bypass. Sanitized evidence (local artifact excluded from GitHub).
- The marker7 tunnel/API previously passed14 actual authenticated JPEG/PNG checks. These are separate from physical picker acceptance. Marker8's cover, onboarding/professional selections, toast touch passthrough and original HEIC device acceptance are not yet claimed.

The first browser localization run exposed missing UTF-8 metadata in the synthetic harness; the fixture was corrected and all language assertions passed. The older broad status locator was scoped to distinguish the existing Saved label from the new toast; neither persistence assertion was removed.

## PowerShell and device connection

From `<repository-root>`:

```powershell
$env:PATH = "$PWD\.tools\node-v24.22.3-win-x64;$env:PATH"
node node_modules/vitest/vitest.mjs run
Push-Location apps/mobile
try { node ../../node_modules/jest/bin/jest.js --runInBand --silent } finally { Pop-Location }
node node_modules/typescript/bin/tsc -p apps/mobile/tsconfig.json --noEmit
node node_modules/typescript/bin/tsc -p apps/web/tsconfig.json --noEmit
node node_modules/typescript/bin/tsc -p tsconfig.tools.json --noEmit
node node_modules/@playwright/test/cli.js test tests/e2e/workflow-regressions.spec.ts tests/e2e/business-timeline.spec.ts tests/e2e/customer-booking-web.spec.ts tests/e2e/customer-booking-mobile.spec.ts tests/e2e/business-web.spec.ts tests/e2e/business-mobile.spec.ts tests/e2e/workspace-mobile.spec.ts --project=web --project=mobile-preview --reporter=list
```

Services remain running; do not duplicate them. Reusable clean start: `.\scripts\start-iphone.ps1`. Current Expo connection: `exp://<LAN_IP>:8183`, QR (local artifact excluded from GitHub), badge **device-trace-8**. The served iOS bundle contains shared feedback/recovery and returns HTTP200 with a verified current HTTPS lease. Logs: `.tools/p0-cover-feedback-device8.stdout.log`.

Physical check: reopen Expo Go at the QR; save logo then immediately select cover while the toast is visible; recover any old intent explicitly before saving a replacement. Check onboarding/professional pickers separately, three-second feedback, failure retention and reopening/restart persistence. No completion claim until those device checks pass.

Skills: systematic-debugging for tracing/reproducing picker gates; verification-before-completion for measured results. 21st read-only UI review used for the notification renderers; no external component code/dependency was copied.
