# P0 cover recovery / owner-contract 403 — 2026-12-28

**OPEN until marker-10 physical cover upload and restart/display acceptance.** Local changes and authenticated server acceptance are ready; no claim that an iPhone cover has persisted yet. No migrations, approval changes, push, merge or deployment. Existing Calendar, Receipt Printer, verification work and P0 double-booking investigation remain preserved. PR24 stays draft.

## Confirmed live failure

Earlier physical logs stop at `checking / HTTP0 / PENDING` without a cover POST. `use-photo-upload.ts` explicitly threw PENDING when a selected replacement differed from the old journal asset and owner readback lacked the old media ID. Thus choosing a fresh cover could never dispatch it.

Marker9 traced the original pending operation `<local-operation-id>`. Its JPEG file **exists**, with declared/actual size **289815 bytes**. Trace `local-device-trace` transferred all **290514 multipart bytes** to Next. Next rejected at `session /403 /FORBIDDEN`; client elapsed1248ms. This attempt was not a conversion, missing-file, tunnel-throughput or multipart-body failure. Database inspection still found logo1/professional2/cover0, Storage3 and cleanup0. Sanitized actual-device trace (local artifact excluded from GitHub).

The installed owner response now contains `postApprovalEditsEnabled`; the running pre-change Next bundle did not contain that field in its strict owner schema. `actorFor` classified schema parse failure as FORBIDDEN alongside authorization failures. The native handler verified its current actor/session and read back the owner before sending; its journal stores no session/token. No expired-session explanation is asserted. The compatible API has been rebuilt, accepts that optional known field and advertises `ownerContract:2`. Future incompatible owner shapes stop with503/SCHEMA_REQUIRED and safe `OWNER_CONTRACT_MISMATCH` diagnostics. Real identity/actor/tenant/ownership/publication denials still stop before reservation/Storage. Readiness now requires the matching owner contract.

The working logo and failing cover use the same credentials/native uploader. The cover reached session verification, before reservation/image validation. The difference was the stale journal branch and then the running contract version, not a different cover RPC or unsupported database kind.

## Recovery change

The journal retains one immutable uncertain operation and an optional selected replacement, each with a stable UUID/asset. Normal Save first reconciles/resumes the original ID. Only authoritative attachment readback permits atomic journal promotion to the replacement. It then uploads/confirms that replacement in the same Save. No journal deletion on absent readback; no new retry identity; no intermediate "Photo saved" for the selected replacement. Interrupted response/remount restores the latest selection and resumes the appropriate ID.

Late journal reads cannot overwrite a newer operation. Discard removes only an undispatched replacement, retaining an uncertain original. Native file existence is checked before transfer; missing original cache reports FILE_MISSING and retains both intents rather than inventing a server outcome. Automatic recovery of an evicted legacy file with no committed attachment is not claimed. Current physical evidence proves this original file remains available.

Cover conversion still decodes/crops/encodes pixels at16:9 with the existing30-second processing and30-second HTTP/90-second task bounds. No timeouts or image/size validation were relaxed. Sanitized metadata reports source/output dimensions, MIME, bytes, file availability, stable IDs, current actor/session-user match booleans, transfer, promotion and authoritative readback. URIs, credentials, token values and image bytes are not logged.

## Misleading preference toast

`PreferencesBridge` called `retry()` on every iOS foreground transition, including returning from the picker. `NativePreferences.sync(force=true)` announced "Preferences saved" even with no mutation. Foreground/hydration now refresh silently. Explicit preferences changes/retries retain confirmed success feedback. Photo success still requires its own authoritative media readback.

## Transport / actual checks

Cloudflare registrations repeatedly failed DNS; unpublished endpoints remained not ready. DNS renewal is bounded to3 registrations, with unchanged per-attempt deadlines; permanent401/403 never renew. A QUIC comparison also registered its edge but failed DNS and was stopped. No broken origin was published to Expo.

The current free development fallback uses existing Windows SSH, an anonymous tunnel-only generated identity (ignored files), and a dedicated host-key pin verified against [the provider's published fingerprint](https://pinggy.io/help/). Personal SSH keys/agents are disabled. The provider is **development-only**, not a production dependency. Its [screening header](https://pinggy.io/docs/http_tunnels/screening/) affects only the provider interstitial; browser Origin/CSRF allowlists, application auth, RLS and private Storage remain unchanged. Exact leased provider hostnames are validated; lookalikes fail. Public/private native image reads carry the provider header where needed.

- Real maximum5MiB body reached Next multipart validation over HTTPS in **8567ms**, within the unchanged10-second transport gate.
- **14/14 real authenticated HTTPS JPEG/PNG checks pass**, including concurrent logo/cover requests, one attachment/object on replay, private byte readback, deletion and protected-data/function/history preservation after isolated fixture cleanup. Also14/14 loopback checks. Result (local artifact excluded from GitHub). These are explicitly server acceptance, not iPhone success evidence.
- Shared530 tests pass; full native315 tests pass. Includes automatic two-intent cover recovery, lost old response/remount,16:9 conversion, silent foreground preferences, contract compatibility/fail-closed behavior and exact fallback-host validation. Existing timeout/network/cancel/conversion tests remain passing. Types/lint/build and served iOS bundle checks are recorded alongside this report.

Both services are supervised. Expo `exp://<LAN_IP>:8183`; marker10. QR (local artifact excluded from GitHub). Await actual Save, authoritative cover/object readback and user confirmation in editor, customer profile, Home and Explore after restart. Only that can close this P0.

## PowerShell checks

From `<repository-root>`:

```powershell
$node = (Resolve-Path .\.tools\node-v24.22.3-win-x64\node.exe).Path
& $node node_modules/vitest/vitest.mjs run
Push-Location apps/mobile
& $node ../../node_modules/jest/bin/jest.js --runInBand
Pop-Location
& $node node_modules/typescript/bin/tsc -p tsconfig.tools.json --noEmit
& $node node_modules/typescript/bin/tsc -p apps/mobile/tsconfig.json --noEmit
& $node node_modules/typescript/bin/tsc -p apps/web/tsconfig.json --noEmit
& $node scripts/ilocal-device-trace.ts --smoke
# Explicit loopback acceptance, never physical/HTTPS evidence:
& $node scripts/ilocal-device-trace.ts --smoke-local
# Starts and validates both services; don't launch a duplicate while running:
.\scripts\start-iphone.ps1
```

Skills: systematic-debugging for live boundary tracing, test-driven-development for the reproduced failures, verification-before-completion for evidence boundaries. No new application dependency was installed.
