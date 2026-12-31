# P0 photo uploads - 2026-12-27

## Current gate: OPEN - physical iPhone upload required

Device follow-up: previous launcher/network fixes did not establish native upload success. Old Metro logs contain six generic native transport failures; the previous catch discarded their underlying exception. No successful physical upload has been claimed. Read-only baseline: business_media count0.

Installed Expo58.1.5 replaces global fetch with Expo fetch unless the explicit RN-fetch compatibility flag is set. Its actual convertFormDataAsync rejects the former React Native {uri,type,name} object with Unsupported FormDataPart implementation, before native request.start or any HTTP upload. A test imports the installed SDK encoder and reproduces this exact exception; tests also verify its JPEG/PNG byte-readable file encoding. Shared PhotoFields now appends expo-file-system File, pinning the already installed58.0.18 in mobile package/lock declarations. The component regression failed before the change and passes afterward. This is a confirmed encoder defect; the live physical device exception still requires a correlated capture.

The tunnel re-registered again during this investigation. The former supervisor restarted Metro on readiness loss, leaving an already running phone capable of retaining the old origin. Development-only Metro /__media-origin now returns only a short-lived public verified HTTPS lease. Native media requests resolve it before sending credentials; expired leases fail closed. Metro stays running during tunnel changes. Observed the live tunnel change from340614c8e748ac to d358139c8a6dae with Metro PID28260 unchanged; discovery served the new verified lease. Production ignores discovery and retains its configured permanent HTTPS API. No credentials or photo bytes travel through the discovery endpoint.

Temporary diagnostic build marker: device-trace-3. Native failures retain sanitized underlying error text. X-Media-Trace correlates native attempts with proxy receipt/body-size/status and Next stage/code. Development connectivity/persistence probes carry no authentication. The RN inspector hook chains existing handlers and never reads bodies or auth headers. Logs: .tools/ilocal-device-trace.stdout.log, .tools/ilocal-device-trace.stderr.log and .tools/ilocal-device-trace.log. Physical confirmation must include the visible build marker, real POST trace, HTTP201, authoritative readback and matching private Storage attachment. QR: evidence/p0-media/ilocal-device-trace.png.

Checks in this follow-up:28 focused native/encoder/origin-lease assertions passed; mobile/tools TypeScript and targeted lint passed. PC HTTPS probe used trusted TLS1.3 without redirects; this is explicitly not an iPhone TLS result. No new synthetic server acceptance was substituted for physical acceptance. No migrations, push, merge, deployment, booking/date/time, Calendar or Receipt Printer changes.


## Startup follow-up

Confirmed locally: an older launcher still owned3183/3184. The original command built successfully then exited1 without printing the bind error. A second launcher overwrote state despite not owning the ports. Also, SSH re-registration changed the origin while Expo kept the former hostname. The previous hostname returned502 although the loopback API was healthy.

Fixed: reserve ports before build/state writes; report startup errors and Next/SSH exit codes; invalidate failed state; publish an atomic45-second readiness lease only after actual HTTPS-to-Next verification. The new supervisor reads only its own media child's verified lease, starts Expo with the current origin and --clear, verifies the served iOS bundle, and pauses/restarts Expo when readiness/origin changes. IPC shutdown lets the Windows media child clean up its own Next/SSH processes.

Reusable command (keep its terminal open):

```powershell
.\scripts\start-iphone.ps1
```

Already running processes must be stopped before starting another instance; duplicates fail clearly without changing the existing origin. No manual origin variables needed. Runtime diagnostics: .tools/ilocal-device-trace.log; current lease: .tools/ilocal-device-trace.json. The local session started by Codex logs to .tools/ilocal-device-trace.stdout.log and .tools/ilocal-device-trace.stderr.log.

Regression evidence: duplicate exit1/EADDRINUSE with state owner/origin unchanged; injected SSH termination recorded exit4294967295 and caused media/supervisor exit1, blanked origin and stopped Next/Expo. State validation and media unit tests18/18; targeted lint/tools TypeScript pass. Authenticated full JPEG/PNG acceptance23/23 passed; post-restart JPEG/PNG upload, exact private Storage bytes, authoritative readback and deletion smoke8/8 passed. Both runs cleaned only their synthetic fixtures and preserved pre-existing protected data. The final IPC shutdown regression also stopped all three listening ports cleanly. The single-command wrapper was used to start the final running services. No appointment/date/time, Calendar or Receipt Printer implementation was edited for this follow-up.

Status: partial; physical iPhone acceptance remains required. PR24 stays draft. Pending P0 double-booking investigation remains open and untouched. No migrations, push, merge or deployment.

Confirmed failure: the running Expo iOS bundle (HTTP200, actual Metro output) embedded <temporary-development-origin>. That origin returned HTTP502. Local Next/proxy ports3183/3184 were absent; saved harness state was stopped. This fails at API transport before session verification, reservation or Storage. This reproduces the current configured pipeline, not a captured historical device request. Empty tables alone were not evidence of a database defect.

Restored the local harness and restarted Expo with its current origin; fetched the iOS bundle again and confirmed only the new tunnel origin. Existing readiness advertised proxy health alone. It now executes an unauthenticated POST through the Next media handler and requires its expected403/FORBIDDEN; upload acceptance remains a separate authenticated test.

All onboarding, business logo/cover and workspace professional controls use PhotoFields. Inspected workspace-editors, workspace-team, business-onboarding-model, prepare-business-photo, request-client and media-server. Native FormData correctly leaves Content-Type/boundary generation to React Native; this inspection does not prove device encoding. Expo manipulator uses actual decoding/re-encoding, not renamed HEIC. Existing tests mock native decoding, so HEIC conversion remains unverified on hardware.

Changes: shared photo diagnostics report safe stage/HTTP/code and preserve failed selections; server adds X-Media-Stage and allowlisted diagnostics for multipart, session, image validation, service configuration, reservation, Storage, commit and cleanup. No URLs, account IDs, tokens, file paths or provider messages are logged by these diagnostics. Server supports a server-only SUPABASE_SECRET_KEY with existing development fallback. Auth validation, actor/session RPC arguments, moderation, RLS and private Storage remain enforced. No success is shown without authoritative client readback.

Verification: initial restored authenticated HTTPS run passed23 checks, including reservation/upload/commit, exact private Storage bytes, replacement/deletion, cross-tenant denials, invalid-content rejection and protected-state preservation after scoped synthetic cleanup. Revised authenticated run passed23/23, exercising real PNG cover bytes alongside JPEG logo/professional bytes. See ignored .tools/ilocal-device-trace.json for latest actual result. Focused unit tests10/10 and native mocked tests14/14 passed; targeted lint, tools/mobile TypeScript passed. Isolated production Next build passed. Additional pending-review run passed4/4: committed attachment preserved, upload/deletion forbidden, anonymous access denied and pre-existing protected state preserved. Initial fixture submission correctly failed ONBOARDING_INCOMPLETE; adding synthetic hours/settings satisfied the real publication guard. Device multipart, actual HEIC conversion, device restart persistence and published-revision/public-version behavior are still required; none are claimed as passed.

## Exact PowerShell commands

Run from the repository root. Terminal1 runs the development-only media service continuously:

```powershell
$env:PATH = "$PWD\.tools\node-v24.22.3-win-x64;$env:PATH"
node scripts/start-ilocal-device-trace.ts
```

Once its temporary HTTPS origin is printed, terminal2:

```powershell
$env:PATH = "$PWD\.tools\node-v24.22.3-win-x64;$env:PATH"
$state = Get-Content .tools/ilocal-device-trace.json | ConvertFrom-Json
if ($state.stopped) { throw 'Media service is stopped' }
$env:EXPO_PUBLIC_SITE_URL = $state.origin
node scripts/start-onboarding-iphone.ts --check --require-media
node scripts/ilocal-device-trace.ts
node scripts/ilocal-device-trace.ts --smoke
node scripts/ilocal-device-trace.ts --pending
if ($LASTEXITCODE -ne 0) { throw 'Authenticated acceptance failed' }
node scripts/start-onboarding-iphone.ts --require-media
```

Stop an existing Expo listener before running the final command; restart Expo whenever the temporary origin changes. Reopen Expo Go on the same Wi-Fi. Test JPEG, PNG and an original iPhone HEIC across onboarding/logo/cover/professional photos; verify exact authoritative association, replacement, removal, sign-out/in and force-close/restart. Test pending review and published edits using a separately approved synthetic moderation fixture; verify public approved media remains unchanged until review. Record any displayed stage/HTTP/code. Never paste credentials into reports.

```powershell
node node_modules/vitest/vitest.mjs run scripts/business-media.test.ts scripts/professional-media.test.ts
node node_modules/typescript/bin/tsc -p tsconfig.tools.json --noEmit
```

Native focused command from apps/mobile (uses its existing Jest configuration):

```powershell
& ../../.tools/node-v24.22.3-win-x64/node.exe ../../node_modules/jest/bin/jest.js --runInBand src/iphone-photos.test.tsx
```

## Permanent production architecture (prepared design, not deployed)

Keep one shared authenticated Next media service behind a stable owned HTTPS origin configured into Expo at build time. Never use localhost.run, tunnel state files or acceptance scripts in production. Keep privileged credentials server-only; validate bearer user/session and tenant capability before reservation; decode/strip metadata, upload privately, commit through existing transactional RPCs and re-read authoritatively. Retain queued cleanup/reconciliation for lost commit responses. Monitor safe stage/status/code and authenticated synthetic canaries; HTTP liveness is insufficient.

Deployment must first prove the provider accepts multipart bodies over5MiB plus overhead and supports Sharp. Verify current hosting limits before selecting configuration. If the selected serverless provider cannot carry that payload, do not silently reduce the advertised limit or bypass decoding. Prepare a signed private staging upload protocol: authenticated tenant/session-bound reservation, short-lived path-scoped URL, bounded private staging upload, server-side download/validation/re-encoding, final private upload and existing commit. Only committed validated attachments are readable; staging expires through scoped cleanup. This protocol requires reviewed implementation and acceptance before production; it is not implemented here. Existing Next route remains the shared development implementation.

## Freeze/retry follow-up — 2026-12-28

**Physical logo now confirmed:** actual iPhone HTTP201, authoritative attachment readback and later private/unapproved Storage persistence are verified. The follow-up cover-picker and shared feedback changes, marker8 QR and remaining physical gates are in [P0_COVER_AND_FEEDBACK](P0_COVER_AND_FEEDBACK.md). The full photo gate remains open for cover, onboarding/professional and original HEIC device checks.

**Latest origin investigation:** the repeating untraced origin403 entries were generated by the old readiness POST itself. Read-only readiness and marker5 diagnostics replace it; exact browser-origin and bearer/session protections remain enforced. See [confirmed reproduction and current iPhone connection](P0_MEDIA_ORIGIN.md). Physical upload/persistence remains open.

The shared native Save handler had awaits without bounded completion and tied photo work to form busy state. A stuck conversion, session call, request or response body could hold Save indefinitely. All native photo entry points now share an independent cancellable task: session 10s, discovery 8s, journal 5s, conversion 30s, request/body 30s, readback 12s and total 90s. Timeout/cancel races release UI even if a native dependency ignores abort. Unmount/background also cancels; late results cannot update the editor. Selection survives failure, progress and Cancel are visible, and form operations have separate state.

The upload UUID and selection are journaled before POST. Retry reconciles authoritative association first, then reuses that UUID. Server replay verifies actor, tenant, media kind and professional. Concurrent reservation recovery never overwrites/deletes an existing object; matching bytes can complete, conflicting bytes fail safely. Explicit discard leaves an uncertain journal available for status checking. No fake success or relaxed validation.

Latest real authenticated cloud smoke: **12/12 passed**, including JPEG/PNG concurrent HTTP201/201, one attachment/object per ID, replay, private bytes, deletion and fixture cleanup. Native suite **283 passed** including network/body timeout, conversion failure, cancellation, late response and remount reconciliation; shared **495 passed**. No real-device/HEIC success claimed. See [workflow report and commands](P0_WORKFLOWS.md).

The earlier two-terminal/manual-origin instructions above are historical. Current supported launcher is `.\scripts\start-iphone.ps1`: it validates upstream Next, leases readiness and starts Expo with live-origin discovery. Tunnel rotation no longer restarts Metro or invalidates the embedded discovery endpoint. Current QR is linked in the workflow report; keep the physical gate open.

Skills used: systematic-debugging for boundary tracing; verification-before-completion for reporting actual checks and remaining gates.
