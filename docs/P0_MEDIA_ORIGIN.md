# Repeating media origin 403 — 2026-12-28

**Later physical evidence:** marker7 logo completed on the actual iPhone (HTTP201 plus owner readback); read-only Cloud SQL verifies its private, unapproved Storage object persists. Cover selection then exposed a separate client recovery gate. See [marker8 picker/feedback fix and remaining device checks](P0_COVER_AND_FEEDBACK.md). Historical unverified-device statements below describe the earlier checkpoints.

## Confirmed cause

The development readiness handler performed `POST http://127.0.0.1:3183/api/business-media` without Origin or Authorization and treated its expected 403 as readiness. The HTTPS supervisor called that handler every three seconds. Thus a successful readiness check generated `media_upload / origin / 403 / FORBIDDEN` continuously. These untraced entries did not prove that an iPhone upload reached Next.

Live reproduction before the change: a single traced `GET /__acceptance` produced proxy request, an **untraced Next origin 403**, then proxy HTTP200. A bearer-shaped request with no Origin advanced to multipart validation (HTTP400); adding a foreign Origin returned origin HTTP403. This isolated the repeating rejection to the probe.

## Fix and security boundary

- Readiness now uses read-only `GET /api/business-media`, validating the Next runtime/configuration response, service version and expected project. No reservation, upload, authentication attempt or database write is simulated. The response still explicitly says `authenticatedUploadVerified: false`.
- The supervisor probes every ten seconds with a 45-second readiness lease. A 401/403 from upstream readiness is fatal (`UPSTREAM_READINESS_FORBIDDEN`), not an endlessly retried mutation. A newly registered development endpoint must also pass a maximum-size body check before its lease is published (details below).
- Mutation origin policy is unchanged: exact configured browser site Origin, or explicit bearer transport with no Origin / exact configured Expo Origin. Development-only localhost exceptions remain development-only. Tunnel Host or forwarded headers confer no trust. An arbitrary/opaque Origin still fails, even with bearer syntax. Supabase still verifies the actual live session, business capability, tenant and RPC permissions.
- The media-only proxy preserves Origin and Authorization but ignores incoming Host/forwarded headers for upstream routing. Next generates loopback routing headers. The general Next proxy excludes `/api/`; API CSRF checks run in `request-client.ts`.
- Timestamped correlation logs record canonical Origin, Host, forwarded host/protocol, bearer **presence/type**, policy reason, stage/status/code and safe trace. Tokens, cookies, file bodies and URL credentials are never logged. `acceptance-*` traces identify synthetic API tests; `phone-*` traces identify app-tagged traffic, not independently authenticated device provenance.
- Native fetch requests omit cookies; disk uploads supply explicit bearer headers. The server selects the bearer client whenever Authorization is present and never falls back to browser cookies on an invalid token. Permanent 401/403 ends without parsing response JSON, preserves selection and releases busy state. Native disk transfers still have a bounded response deadline. There is no automatic upload retry; a regression advances two minutes and observes one request.

## Verification

- Full shared suite after the tunnel guard: **507 tests passed** (70 files).
- Full native suite after marker6: **285 tests / 47 suites passed**, verified runner exit0. Includes24 photo tests for permanent403, cleanup, retained selection, no automatic retry and disk-backed multipart options/progress.
- Changed-file ESLint and mobile/web/tools TypeScript passed; the supervised isolated Next production build and live iOS bundle both succeeded.
- Live read-only Next and HTTPS proxy readiness: HTTP200. Marker6 iOS bundle HTTP200 included disk upload/live discovery; marker7 adds the verified Cloudflare lease. A real incomplete HTTP request (7 of1000 declared bytes) returned `proxy_body / HTTP408 / UPLOAD_BODY_TIMEOUT` after **30.01seconds**, without reaching Next. Final transport-focused native run: **39 tests passed** after discovery changes; the full285 run preceded the additional discovery test.
- Real authenticated JPEG/PNG acceptance: **14/14 passed**, including private bytes/association, concurrent HTTP201/201 with one record/object, replay, deletion, foreign-Origin/forwarded-header rejection, forged bearer/session rejection, schema/history preservation and scoped fixture cleanup. The initial13-check run failed its final cleanup/preservation guard without retaining the cause; read-only inspection found zero invocation-owned users/businesses. Safe stage/table diagnostics were added, stale passing result files invalidated before each run, and the fresh run passed the unchanged preservation guard. See `.tools/ilocal-device-trace-results.json` (started10:58:14Z, finished10:59:35Z). No reason for the initial guard failure is invented.
- **Physical iPhone acceptance remains OPEN; marker5 failed on the device**, as detailed below. Synthetic hosted acceptance is not physical-device proof.

## Captured physical request and marker6 follow-up

The user confirmed marker5 failed. Its real trace was `local-device-trace`. Both phone connectivity GETs completed HTTP200 without redirects. At10:58:05Z its cover POST reached the proxy with multipart Content-Type, Origin absent and bearer syntax present. The body never completed, there was no matching Next upload event, the client reported `uploading / HTTP0 / TIMEOUT` at its30-second bound, and the proxy later observed request abort at10:59:18Z. Subsequent status checks found no committed attachment. Therefore **this device failure was between native body transmission and proxy body completion, before Next origin/session/RPC/Storage handling**. The bearer was not server-verified because Next never received the request. The earlier origin403 storm was a separate probe defect.

Marker6 switches all shared native photo POSTs to the installed `expo-file-system`58.0.18 disk-backed foreground upload task with explicit MIME, the same metadata/UUID/bearer, AbortSignal, real byte progress and the existing deadlines/reconciliation. Browser uploads retain fetch. The installed native implementation uses `URLSessionUploadTask` from a multipart file instead of the stalled buffered `expo/fetch` data-task path. [Official SDK58 upload/progress documentation](https://docs.expo.dev/versions/latest/sdk/filesystem/#uploading-files-with-progress) supports this API and requires58.0.16+ for iOS safety; the repository pins58.0.18.

The development proxy now logs only expected/received byte counts and HTTP framing, and terminates an incomplete body at30seconds with `proxy_body / HTTP408 / UPLOAD_BODY_TIMEOUT`. No image bytes or multipart fields are logged.

## Confirmed tunnel bottleneck and marker7

Full-size desktop reproduction excluded an iPhone-specific explanation: a5MiB multipart request reached only106,089 bytes through localhost.run in30seconds before HTTP408. The same5MiB request completed on loopback in82ms. Even64KiB took16.59seconds through localhost.run with `Connection: close`; changing connection persistence did not remove the bottleneck. Thus prior3KiB JPEG/PNG fixtures and GET liveness were insufficient transport acceptance. This is measured path throughput, not a claim about a fixed published provider rate. [The provider documents shared free-tier bandwidth](https://localhost.run/docs/free-tier).

Using the already installed cloudflared2026.12.2 against the **same proxy/Next API**,64KiB completed in654ms and5MiB in4,648ms. These requests intentionally used an invalid business ID and expected `multipart / HTTP400`, proving the entire body reached Next validation without any database mutation. They are transport tests, not authenticated photo success.

The single-command launcher now supervises an accountless Cloudflare Quick Tunnel using HTTP/2, loopback-only origin/metrics and no automatic binary updates. It requires the existing `.tools/cloudflared.exe`, reports missing/runtime failures, and never silently falls back to the known slow SSH path. Before publishing each new HTTPS origin, a5MiB multipart probe must reach Next's expected validation stage within10seconds; failure stops with `MEDIA_TUNNEL_THROUGHPUT_FAILED`. The monitor then uses read-only GET, not repeated POST403s. No real token is sent by this structural probe. Authenticated API acceptance remains separate and readiness still does not claim it.

Native development discovery accepts the current leased HTTPS Cloudflare transport host; **browser mutation/CORS origins are unchanged** and a trycloudflare Origin with bearer is explicitly regression-tested as rejected. No wildcard CORS, Host/forwarded trust, ATS exception, RLS or Storage change. [Quick Tunnels are temporary development endpoints, not production infrastructure](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/). Production still requires the stable owned HTTPS architecture documented in P0_PHOTO_UPLOADS.md.

Marker7 combines the native disk/progress transport with this throughput-verified endpoint. The actual supervised startup transferred5MiB in7,208ms before publishing `<temporary-development-origin>`. Fresh authenticated acceptance through this Cloudflare origin then passed **14/14**, including unchanged protected-data/schema/history checks and fixture cleanup; the latest `.tools/ilocal-device-trace-results.json` identifies this endpoint. The served iOS bundle/metadata/HTTPS health were rechecked HTTP200 with marker7. Actual marker7 iPhone upload/persistence remains the final gate.

Continue follow-up at approximately12:46UTC: the same supervised services and lease remained healthy; HTTPS200 and a fresh5MiB body reached Next in4,451ms. Metro `/json/list` reported zero attached debug targets, and the Expo automation connector reported no local device target. No cloud simulator/build or paid session was started. No marker7 phone upload has been observed; physical persistence remains unverified.

## PowerShell

From `<repository-root>`:

```powershell
$env:PATH = "$PWD\.tools\node-v24.22.3-win-x64;$env:PATH"
node node_modules/vitest/vitest.mjs run
Push-Location apps/mobile
try { node ../../node_modules/jest/bin/jest.js --runInBand --silent src/iphone-photos.test.tsx } finally { Pop-Location }
node scripts/ilocal-device-trace.ts --smoke
$dev = Get-Content .tools/ilocal-device-trace.json | ConvertFrom-Json
Invoke-RestMethod 'http://127.0.0.1:3183/api/business-media'
Invoke-RestMethod ($dev.origin + '/__acceptance')
Get-Content .tools/p0-origin-device7.stdout.log -Tail 30
```

Subsequent clean launch: `.\scripts\start-iphone.ps1` (do not duplicate the active launcher). Current Expo connection at this run: `exp://<LAN_IP>:8183`; QR (local artifact excluded from GitHub). Phone must share the Wi-Fi. Force-close Expo Go and reopen to load marker7, then retry the retained photo. The tunnel hostname is leased/discovered dynamically and remains development-only.

PR24 remains draft. No migrations, push, merge or deployment. Calendar/date/time/receipt work, prior photo remediation and the separate P0 double-booking investigation remain preserved. Skills: systematic-debugging for live boundary tracing; verification-before-completion for measured results and the explicit device gate.
