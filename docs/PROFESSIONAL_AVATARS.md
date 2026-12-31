# Professional avatars — 2026-12-28

Implemented locally. PR24 was read and remains draft/unmerged. No migrations, grant changes, push, merge or deployment. Progress remains 18/21; Stage1.8, physical acceptance, the cover PENDING investigation and the separate P0 double-booking investigation remain open. Existing photo upload/success feedback, Calendar, date/time and Receipt Printer changes are preserved.

## Confirmed findings

- Both real employee photos exist in private Storage, decode correctly and remain **unapproved**. Their JPEGs are 164232 bytes/1200×1600 and 139983 bytes/900×1600. Anonymous catalogue excludes them correctly. They were inspected read-only and never approved or changed. [Metadata](evidence/professional-avatars/live-metadata.json).
- Installed catalogue chain `get_public_business → business_projection → business_projection_before_reviews → business_profile_projection` includes professional `staffId` and filters approval/active staff. There is no missing-column migration to apply.
- Native avatars previously read the current origin synchronously; that value can be null before any upload, and origin discovery is not reactive. They could remain initials without ever requesting eligible image bytes. Failed image IDs also stayed latched until the ID changed; private bearer headers were only read once.
- Calendar/appointment surfaces and the web Team editor lacked the shared avatar. Native Team omitted it entirely for roles without an owner onboarding snapshot.
- An initial resolver implementation failed real acceptance with `42501`: service-role SELECT on `business_media` is deliberately revoked. Fixed without grants: customer resolution uses the anonymous public catalogue RPC; tenant resolution uses the caller's existing RLS SELECT. Bytes always pass anonymous eligibility checks before and after Storage I/O. Owner-only private previews retain the existing authenticated media-ID route.

## Resulting behavior

The shared web/native avatar resolves the current approved employee photo using business+staff identity. Public callers also send the business slug, checked against the returned tenant ID. Team/calendar callers use their tenant session. Pending replacement keeps the old approved public picture until review; the installed review transaction then supersedes it. Deletion yields initials. Private owner previews stay separate.

`/api/business-media/professional/[businessId]/[staffId]` streams from private Storage, with `private, no-store`; no object keys or signed URLs reach the UI. Thus signed-URL expiry cannot strand a cached avatar. Native images disable disk/memory caching, reset reused image views and resolve the current HTTPS lease before loading. Foreground/browser focus, confirmed photo save/delete notifications and media-ID changes invalidate failure/cache state. Session refresh rebuilds private bearer headers. Failed loads use accessible initials. Listener/timer cleanup and late-result guards are bounded.

No browser CSRF/CORS allowlist, authentication, RLS or moderation rule was weakened. The proxy now validates the pathname while forwarding the query unchanged, so public slug resolution works through HTTPS. Production uses the existing stable owned media origin; development lease/tunnel code remains development-only.

## Actual verification

- Shared: **519 passed**. Full native: **309 passed**. Browser workflow/calendar/avatar regressions: **14 passed**. Mobile/web/tools types and changed-file ESLint pass. Next isolated production build passes. 21st read-only avatar review: no findings.
- **11/11 real authenticated HTTPS API/Storage checks pass**, with invocation-owned synthetic fixtures, real JPEG upload, public catalogue approval projection, tenant denial, private proxy readback, preserved approved picture during pending PNG replacement, installed synthetic review, PNG readback from fresh clients, deletion, and protected-data/schema/history preservation. Also 11/11 loopback checks. Fixtures and Storage were cleaned; no real user media was moderated. [HTTPS result](evidence/professional-avatars/authenticated-acceptance.json).
- Test-only review uses the already-installed publication decision function on this invocation's fictional business. This is not a claim of admin browser/MFA acceptance. Fresh-client readback is not a physical app/server restart test.
- Earlier tunnel attempts failed DNS readiness and were never published as operational. The active Cloudflare tunnel passed a real 5MiB Next multipart check in **4619ms**. The alternate SSH tunnel was rejected by the same 10-second body gate and stopped. No upload timeouts increased. DNS/HTTP readiness transitions now report sanitized codes without continuous repeated messages.
- Served iOS bundle: HTTP200, contains the new shared avatar/slug handling and live origin discovery; discovery matches the verified HTTPS endpoint. [Bundle evidence](evidence/professional-avatars/ios-bundle.json).
- Both services remain supervised. Expo: `exp://<LAN_IP>:8183`. QR (local artifact excluded from GitHub). Physical rendering/replacement/deletion/restart acceptance is **OPEN**. Existing unapproved photos should appear only in authorized private previews, not customer booking. An approved test photo is needed for physical public-picture acceptance.

## Exact PowerShell commands

From `<repository-root>`:

```powershell
$node = (Resolve-Path .\.tools\node-v24.22.3-win-x64\node.exe).Path
& $node node_modules/vitest/vitest.mjs run
Push-Location apps/mobile
& $node ../../node_modules/jest/bin/jest.js --runInBand
Pop-Location
$env:PATH = "$(Split-Path $node);$env:PATH"
& $node node_modules/@playwright/test/cli.js test tests/e2e/workflow-regressions.spec.ts tests/e2e/business-timeline.spec.ts --config .tools/resumed.playwright.config.ts --project web
& $node node_modules/typescript/bin/tsc -p tsconfig.tools.json --noEmit
& $node node_modules/typescript/bin/tsc -p apps/mobile/tsconfig.json --noEmit
& $node node_modules/typescript/bin/tsc -p apps/web/tsconfig.json --noEmit
# Requires the existing launcher's fresh verified HTTPS lease; creates/cleans synthetic data.
& $node scripts/ilocal-device-trace.ts --avatars
# Explicit loopback-only server acceptance, not HTTPS/device evidence:
& $node scripts/ilocal-device-trace.ts --avatars-local
# Reusable development launcher; do not start a duplicate while it is running:
.\scripts\start-iphone.ps1
```

Skills: systematic-debugging for live boundary tracing; test-driven-development for failure/recovery cases; verification-before-completion for fresh evidence. No new dependency or design replacement was introduced.
