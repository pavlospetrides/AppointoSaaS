# PR #24: iPhone mode, discovery and media follow-up

PR remains draft on `fix/onboarding-saves-redesign`. All seven onboarding stages remain. No migration, real-business mutation, merge or deployment is part of this work. The founder confirmed the professional-photo SQL is already installed; do not reapply the proposal.

## Changes

- Login and native callback resolution read the authenticated user's saved mode. Customer mode opens `/`; business mode resumes an authorized draft or the business hub. Explicit onboarding, booking, invitation and recovery destinations retain precedence. Mode writes run only for the focused business screen so a background route cannot overwrite another account preference. Business selection is actor-scoped and checked against fresh memberships; multiple businesses without a valid saved selection show a selector.
- Customer switching dismisses business stack history before opening Home. Account Settings has Home and My Businesses access; Profile and the hub expose business management/photos. Existing AuthProvider membership validation on foreground is retained; hub publication status, open wizard data and public discovery also refresh on foreground.
- Home/Explore region selectors send `district: 'Limassol', city: ''`. Explicit municipality filters remain exact, including `city: 'Limassol'` when deliberately supplied. Web discovery labels exact municipality searches separately and offers a district selector and refresh. Read-only public RPC verification returned both OParperis and Prl in Kato Polemidia under Limassol.
- Optional covers reuse `kind: 'cover'` in the existing authenticated media infrastructure. Native onboarding review/hub and web onboarding/profile management support preview, crop, upload, replacement and removal. Native cropping uses the OS editor followed by a 16:9 crop; iOS's OS editor uses a square selection. Web has a crop-position slider. Covers and logos render separately; missing covers retain the existing fallback.
- Native HEIC/HEIF, JPEG, PNG and WebP are decoded and resized with the installed image manipulator, with JPEG compression or PNG alpha preservation and a 5 MiB output limit. Web uses browser decoding/canvas conversion; HEIC/HEIF decoding depends on browser support and failures remain optional/recoverable. The server still decodes, validates and strips metadata. Ownership, draft-only editing, publication and Storage policies are unchanged. Upload requests time out, retain failed selections for retry/discard and show one configuration error.

## Temporary HTTPS API

The founder separately authorized a temporary development endpoint. `scripts/start-iphone-media-api.ts` builds the existing Next application into ignored `apps/web/.next-iphone`, binds Next to `127.0.0.1:3183`, and binds an acceptance proxy to `127.0.0.1:3184`. The opt-in `RANTELIO_IPHONE_API=1` build leaves ordinary app/browser-test builds independent. A free [localhost.run SSH tunnel](https://localhost.run/docs/http-tunnels) supplies HTTPS. SSH host checking is enabled with a dedicated known-hosts file; existing private keys/agents are not offered. No TLS validation is disabled. The initial Cloudflare quick tunnel registered but its hostname did not resolve; it is stopped.

The proxy allows only media reads, authenticated media writes and `/__acceptance`. Writes additionally require the actor/business recorded by this invocation in `.tools/iphone-media-scope.json`; every other business is rejected before forwarding. Next still independently verifies the live owner session, draft status and media constraints. Cookies, admin routes, dashboards and arbitrary proxy targets are not exposed. This endpoint is for synthetic media acceptance; web dashboard/preview handoffs need a full approved site origin. Privileged credentials stay in the local server process, never Expo configuration.

The current origin and exact process IDs are in `.tools/iphone-media-origin.json`. The free hostname can rotate or expire; reread it and restart Expo after any change. Keep the computer awake and the tunnel process running. A readiness result alone does not prove a successful upload.

## Exact PowerShell commands

Run from the actual repository, using the existing pinned local runtime (or install the README's exact Node/npm versions):

```powershell
Set-Location 'C:\Users\Pavlos\Documents\appointoSaaS\AppointoSaaS'
$env:PATH = (Join-Path (Get-Location) '.tools/node-v24.22.3-win-x64') + ';' + $env:PATH
node --version # v24.22.3
npm.cmd --version # 11.19.1
```

The session's API is already running. For a later fresh start, run these in terminal one and keep it open; stop any previous acceptance process first:

```powershell
node scripts/start-iphone-media-api.ts
```

In terminal two, with the same pinned PATH:

```powershell
$api = Get-Content '.tools/iphone-media-origin.json' -Raw | ConvertFrom-Json
$env:EXPO_PUBLIC_SITE_URL = $api.origin
Invoke-RestMethod ($api.origin + '/__acceptance')
node scripts/start-onboarding-iphone.ts --check --require-media
```

For repeatable actual HTTP/RPC/Storage acceptance with automatic synthetic cleanup:

```powershell
node scripts/iphone-media-acceptance.ts
```

For physical iPhone acceptance, reuse the prepared fixture from this session. On a later session, prepare one with `node scripts/iphone-media-acceptance.ts --prepare` (refuses to overwrite a retained fixture). Read its test login locally; never commit/share its password:

```powershell
$fixture = Get-Content '.tools/iphone-media-fixture.json' -Raw | ConvertFrom-Json
$fixture | Select-Object email,password,business
node scripts/start-onboarding-iphone.ts --require-media
```

Stop the previous Expo process before starting the launcher. Scan its LAN QR code with a compatible Expo Go client on the same trusted Wi-Fi. Windows cannot perform physical iPhone interactions. Use only the dedicated fictional account; do not edit or publish real businesses.

Acceptance checklist:

1. Select customer mode; confirm Home, then log out/in, force quit and cold launch. Repeat in business mode. Test the business selector with an authorized multiple-business test account; revoked selections must not reopen that business.
2. Visit Account Settings, use Home and My Businesses; switch from a nested wizard to customer mode and verify Back cannot reopen the business stack. Follow intentional booking, invitation, recovery and onboarding links.
3. Search the Limassol district and verify both confirmed businesses; search Kato Polemidia explicitly. Pull to refresh and background/foreground to refresh discovery, memberships and publication status.
4. On the synthetic draft only, open Business photos. Choose an actual HEIC/HEIF iPhone photo and JPEG/PNG/WebP samples; upload logo/cover, crop the cover, reload, replace and remove. Confirm logo and cover are distinct. Repeat a professional photo independently. A selected preview is not upload success: confirm saved media after reload.
5. Disconnect networking during an optional upload, then retry or discard and continue. Confirm there is one error and all seven stages remain navigable. Do not submit/publish the synthetic fixture.

After physical acceptance, clean the retained synthetic account before stopping the tunnel:

```powershell
node scripts/iphone-media-acceptance.ts --cleanup
$api = Get-Content '.tools/iphone-media-origin.json' -Raw | ConvertFrom-Json
Stop-Process -Id $api.pid,$api.nextPid,$api.tunnelPid -ErrorAction SilentlyContinue
```

Foreground launch can instead be stopped with Ctrl+C, which closes its children. The ignored state, fixture, scope, known-hosts, build and result files are never committed. Results distinguish actual HTTPS/API/Storage checks from mocked component/browser regressions and physical iPhone checks.

## Verification

Local verification on pinned Node 24.22.3/npm 11.19.1 passed: full `npm run verify` (447 shared/tool tests including eight pre-existing unstaged MFA tests, 217 native tests, builds, compatibility and Doctor 20/20), subsequent lint/typecheck, 107/107 browser cases, and credential exposure checks across 205 public artifacts. Browser checks used temporary ports 3283/3281 because the founder's existing port-3000 server was left running. Historical screenshot files generated by those tests were restored; no unrelated admin/MFA edits are included.

Actual HTTPS acceptance passed 15 checks against the installed development database and private Storage, with no mocked responses: professional/logo/cover uploads and association, byte-for-byte comparison with the stored server-processed image, anonymous denial, replacement, removal/Storage cleanup, restricted endpoint/business scope, and original protected data preservation after synthetic cleanup. Function definitions/ACLs and migration history were unchanged. This test sends generated JPEG pixels; it does not prove physical iPhone picking or HEIC conversion. The separately prepared fictional account remains available for that manual gate.

Missing-origin public-logo and background-screen account-switch regressions were reproduced failing, then fixed; the complete native suite passed 220/220, including nested customer-switch history clearing, with mobile lint/typecheck passing. Final-head GitHub CI links are recorded on PR #24. Physical iPhone/HEIC acceptance remains a founder-operated gate; no desktop or HTTP test is represented as physical-device evidence. Skills used: systematic-debugging for root causes; verification-before-completion for fresh test evidence.
