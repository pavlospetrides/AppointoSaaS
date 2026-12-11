# Controlled preview and distribution

Stage1.8 continues on `feat/stage-1.8-staging-distribution` and draft PR19. **PARTIAL / BLOCKED,18/21**: remote web preview, signed native installation/device smoke and hosted operational checks have not been performed. The founder's2026-12-11 decision supersedes the original separate-staging requirement for this stage. No additional Supabase project is to be created now.

## Current founder decision - retain Hobby, defer hosting

Retain the existing Vercel Hobby subscription and defer Vercel deployment until commercially eligible hosting is approved. No paid team, upgrade, trial, subscription or charges. The prior authenticated account/plan inspection is complete and reused; do not repeat it or request immediate paid-plan approval. Earlier deployment authorization is now deferred.

Continue independent local/native preparation, prioritizing **direct Android internal APK testing without Google Play registration**. Prepare iOS without buying Apple membership: unsigned Simulator builds and an optional existing Apple Account/Personal Team path. Device IPA/TestFlight distribution stays deferred unless suitable existing access is available.

Prepared paths: android-internal (standalone internal APK, no submission) and ios-simulator (unsigned Simulator artifact), both extending explicit development/shared backend mode. Explicit local-native preflight permits Android/Simulator work without an invented EAS UUID; approved app ID, backend and origin remain mandatory. EAS jobs still require actual project/account/quota and zero-charge execution scope. Only Simulator mode permits approved host loopback; physical-device profiles retain reachable-origin checks. Native compilation need not wait for Vercel: the existing Next app can run locally for web adapters, subject to device transport/HTTPS verification. See [DISTRIBUTION](runbooks/DISTRIBUTION.md) and public-only local templates in docs/deployment/android-local.env.example and ios-simulator-local.env.example.

Actual preview URL: unavailable. Remote hosting, Auth callback additions, Android APK/iOS Simulator compilation, signing/device installation and smoke: **not performed**. Android SDK/JDK and macOS/Xcode tools are unavailable here. No cloud job, signing credential, membership or actual install has been created. Supabase data/51 reservations and safety flags remain protected; no database connection/mutation or fixture changes.

Commercially eligible hosting and separate staging/isolated restore rehearsal remain deferred gates, not passed tests. No current paid-plan/member purchase request. Stage1.8 stays partial18/21; no Stage1.9 or production publication.

## Approved backend arrangement

CPU Clinic / rantelio, ref `pdraombytacqqseueuvf`, is the **shared development and controlled preview backend**. Logical environment `staging` means controlled preview; it does not mean an isolated database. Existing users, sessions, businesses, bookings, Storage objects and all51 AI reservations must survive unchanged. Shared data, quotas, Auth configuration, Storage and worker effects are common to both clients; a preview label is not data isolation. Restrict preview access to the authorized founder/testers and invocation-owned synthetic fixtures, with existing RLS/tenant authorization. Do not copy, reset, replay, restore over or bulk-clean the shared project.

The reviewed registry `packages/api-client/src/deployment.ts` explicitly assigns **both** development and staging to the exact approved ref with `backendMode: shared-development-preview`. Only that exact pair/ref may collide. This is a declared target, never a fallback. Production stays unprovisioned with mode `isolated` and is forbidden from using the shared project. App IDs, EAS UUIDs and origins remain distinct and subject to approval; the controlled preview HTTPS origin is still null until selected.

| Application | Explicit selector / mode | Provider scope | Backend |
|---|---|---|---|
| Local development | APP_ENV=development / shared-development-preview | Local, EAS development | pdraombytacqqseueuvf |
| Controlled web preview | NEXT_PUBLIC_APP_ENV=staging / NEXT_PUBLIC_BACKEND_MODE=shared-development-preview | Vercel Preview only | pdraombytacqqseueuvf |
| Controlled native preview | EXPO_PUBLIC_APP_ENV=staging / EXPO_PUBLIC_BACKEND_MODE=shared-development-preview | EAS preview/testflight, environment preview | pdraombytacqqseueuvf |
| Future production | APP_ENV=production / isolated | Production only, not authorized | Separate approved backend required; currently null |

Use the existing shared project's public publishable key. Preview server configuration uses `SUPABASE_STAGING_SECRET_KEY` as an explicit deployment-scoped alias for the existing shared backend's server key, not a new project/key or fallback to `SUPABASE_DEV_SECRET_KEY`. Only the selected deployment scope may be present. Keep preview's random64-hex cookie secret distinct. Never supply privileged keys to Expo or public variables. Opaque keys still require private dashboard ownership confirmation; offline checks cannot prove their project. The existing development database runner remains unchanged and pinned.

Physical-device builds need an approved reachable web origin and final app ID. EAS jobs additionally need an actual project UUID; explicit local-native compilation does not. iOS Simulator can use approved host loopback. Local localhost development remains available. No identity, origin, project UUID or signing credential is invented. EAS env scopes and native identities remain separate even though the Supabase backend is shared.

## Prepared configuration

- Vercel: `apps/web`, include workspace files outside Root Directory, root npm install, explicit offline preflight before Next build. Automatic Git deployment is disabled; Preview scope must select staging/shared mode. Vercel Production cannot select the shared backend. Existing nonce CSP/no-store headers and hosted HSTS are retained.
- EAS: development/preview explicitly use shared mode; android-internal and ios-simulator inherit development, TestFlight inherits preview; production remains isolated and blocked. Dotenv, OTA updates, automatic submission and push registration remain off. Development is standalone, without an added dev-client dependency.
- `docs/deployment/staging-web.env.example` and `staging-mobile.env.example` pin the actual shared API URL. Existing upload exclusions remain in force; actual archive inspection is still required before an authorized upload.
- `node scripts/verify-environment.ts web|mobile` checks explicit app environment/mode, target, origin, scoped credentials, provider scope and disabled activation flags. `node scripts/database-environment.ts` requires explicit RANTELIO_APP_ENV/RANTELIO_BACKEND_MODE and matching scoped API/DSN. Both are offline, with no dotenv fallback or connection.
- `node scripts/staging-plan.ts` inventories51 existing migration hashes, records the shared-data hazard and deferred pre-production gates. It does not seed, replay migrations or deploy anything.
- `supabase/staging/seed.json` is an unexecuted synthetic recipe requiring separate fixture-mutation approval. `supabase/staging/config.jsonc` is an inactive template for deferred isolated infrastructure; do not materialize/apply it to the shared project.
- [Deployment](runbooks/DEPLOYMENT.md), [distribution](runbooks/DISTRIBUTION.md), [backup/restore](runbooks/BACKUP_RESTORE.md), [rollback](runbooks/ROLLBACK.md), [monitoring](runbooks/MONITORING.md).

Keep AI disabled, database AI budget0, real email/push off, destructive retention off and the existing in-app scheduler intact. No OpenAI calls/spending, new Supabase resources, purchases, remote deployment or paid build is authorized by this configuration decision.

## Remaining native execution gates

These are prerequisites for actual testing, not requests to buy services:

| Prerequisite | No-purchase route / boundary |
|---|---|
| Internal app ID and development origin | Confirm proposed com.rantelio.app.dev and actual device-reachable local Next origin; verify Android/iOS transport behavior. No Vercel origin needed for compilation. |
| Android toolchain, signing and test device | Existing SDK/JDK/ADB and approved internal keystore; direct APK install needs no Google Play registration. None installed/generated here. |
| Optional EAS execution | Existing approved Expo project UUID/account, signing, adequate free quota and zero-charge execution scope; no automatic project creation/upgrade/build. Local compilation requires no EAS UUID. |
| iOS no-membership testing | Mac/Xcode/Simulator for unsigned builds; optionally an existing Apple Account/Personal Team with capability review and periodic reprovisioning. No membership purchase. |
| Installation and owned-fixture smoke | Real artifact identity/hash/signer and selected device; record actual results. Exports/profiles do not establish device execution. |

Hosting approval, Play/store distribution, Apple membership purchase and production/isolated recovery infrastructure are deferred, not current action requests.

## Acceptance and deferred gates

Local evidence is in STATUS: prior builds/exports,42 native tests,382 shared/tool tests and96 browser coverage remain valid for unchanged behavior; focused81/81 checks, lint, tools/API-client TypeScript, frozen Edge checks and offline migration inventory passed for this revision. Prior push CI48625933735 passed for6c6982a. For the no-purchase native revision:20 focused config tests, changed-source/config lint and tools/mobile TypeScript passed; actual Expo local config correctly blocks missing prerequisites before build. Existing full-build/native/SQL/browser evidence is reused, not rerun. This is not new hosted/device execution evidence.

| Gate | Actual state |
|---|---|
| Explicit shared backend and production separation | Locally configured/tested; no remote settings changed |
| Vercel HTTPS preview, callbacks/headers and controlled synthetic smoke | Founder-deferred until commercially eligible hosting is approved; no Hobby deployment or upgrade |
| Android APK / iOS no-membership preparation | Profiles/local preflight/runbooks prepared; actual builds/install/device tests NOT_RUN, required identities/toolchain/access unavailable |
| Hosted log controls/monitoring | Not performed; verify with the actual preview |
| Separate Supabase staging and isolated migration/backup restore rehearsal | **Founder-deferred, outstanding pre-production gates**, not passed and not requested now |

Progress remains18/21; Stage1.8 remains partial while active preview/distribution acceptance is unperformed. Do not infer completion of deferred isolation/recovery gates or start Stage1.9. No production publication.

Guidance already consulted: [Vercel monorepos](https://vercel.com/docs/monorepos), [external pipelines](https://vercel.com/docs/git/external-pipelines), [Supabase environments](https://supabase.com/docs/guides/deployment/managing-environments), [EAS profiles](https://docs.expo.dev/eas/json/). The shared-backend exception is the founder's infrastructure decision, not a claim of provider isolation.
