# Native installation and distribution

Status: configuration prepared; no signed build, upload, tester invitation or device execution performed. [Founder actions](../STAGING.md) are required first. EAS build success, store processing, tester availability and physical execution are four separate gates.

## Shared backend decision - 2026-12-11

Preview and development binaries both use existing `pdraombytacqqseueuvf`, explicitly with shared-development-preview mode; distinct app IDs/schemes/EAS identities do not isolate database records or quotas. EAS preview/testflight keep APP_ENV=staging and must never select Production or another backend. Do not create Supabase resources, replay/seed the shared database, reconfigure its workers or change existing sessions. Use the existing public key only; no server key in EAS. The essential actions now are hosting/origin and Auth allowlist approval, actual preview app/EAS identity, existing signing/account access, selected testers/devices and explicit named build/distribution approval. Production identifiers/infrastructure and separate staging/restore rehearsal are deferred pre-production work. See the reduced list in STAGING.md.

## Identity and build preparation

Proposed Android package / iOS bundle IDs: development `com.rantelio.app.dev`, staging `com.rantelio.app.staging`, production `com.rantelio.app`. Founder must confirm brand ownership/availability and final IDs. No ID is configured in the registry yet. Production is a future setup only. Use separate EAS project UUIDs and the registry's corresponding callback schemes to prevent co-installed apps sharing sessions or links.

The account owner approves the Expo organization/project/team, supplies actual project UUIDs, Apple team/App Store Connect app and/or Play app references privately, then completes the official EAS credential flow without disclosing passwords/MFA/certificates in chat or logs. Reuse valid signing identities; no automatic credential reset/revocation. EAS project initialization may create remote resources and requires explicit approval first. No command in this runbook is permission to initialize/build/submit.

Use the reviewed clean source SHA and pinned Node24.22.3/npm11.19.1 from the workspace. From `apps/mobile`, use official `eas-cli` version24.12.1 or a reviewed compatible exact version; inspect `--version`/`--help` before remote execution. Profile schema guidance was checked in current Expo docs; the remote worker/toolchain has not been exercised. If the selected worker does not support the pin, stop and review the compatible image rather than silently changing the lockfile.

Set public variables in EAS development/preview/production scopes. Profiles explicitly set `EXPO_NO_DOTENV=1`; local `.env.local` must never be uploaded or used as fallback. No privileged Supabase/OpenAI/email/push credential belongs in EAS. The build post-install hook runs offline environment verification; the dynamic Expo config checks profile/registry/UUID alignment before a build. A package/build ID or EAS UUID is not a signing credential. Version0.0.0 is a technical baseline, not an approved store marketing version: agree a meaningful version and monotonic iOS buildNumber/Android versionCode before the first upload; local version source is used, no invented remote counter.

All base profiles explicitly disable `EXPO_PUBLIC_PUSH_REGISTRATION_ENABLED`; preflight rejects activation. Approve a device-reachable development web origin alongside development app/EAS identity before any physical-device development build. Loopback origins are rejected for native builds; staging requires its approved HTTPS origin.

Inspect the provider upload archive's **file names** before building, including monorepo files outside `apps/mobile`. Root and app `.easignore` exclude dot-env, private tools/artifacts, signing files and SQL/dumps, but custom ignores override `.gitignore`; archive inspection is still mandatory. Do not execute an unreviewed archive hook with credentials. Confirm the icon meets store requirements (iOS1024px opaque/default image, correct selected asset); exports alone do not prove archive validity.

| Profile | App/backend | Android | iOS |
|---|---|---|---|
| development | Development isolated identity, existing development backend | Signed standalone internal APK | Internal ad hoc device IPA |
| preview | Controlled preview/shared backend | Signed internal APK | Ad hoc IPA, registered device UDIDs/profile required |
| testflight | Controlled preview/shared backend | Store AAB if separately requested for Play internal | Store-distribution IPA for App Store Connect/TestFlight |
| production | Future production, blocked | Store AAB | Store IPA; no submission configured |

Development intentionally does not set `developmentClient:true`; this repository has no `expo-dev-client`. It runs standalone without Metro. Add a dev-client only if an actual development-client requirement is separately chosen and verified. OTA updates are disabled; changes require a new reviewed binary.

## Android internal installation

After explicit build authorization, from `apps/mobile` run `npx --yes eas-cli@24.12.1 build --platform android --profile preview` using the selected existing account/project. Capture outputs privately. Verify returned build ID, source SHA, staging app ID, profile, artifact SHA256 and signing identity; never select an unrelated latest build. Give only authorized testers a private EAS download link (treat signed URLs as credentials). Install the APK on a dedicated Android test device, allowing installation from that trusted source only; alternatively an authorized SDK operator can run `adb install -r <verified-apk>`. Confirm package, displayed Rantelio Staging name, version and backend; preserve any existing personal app/data and never uninstall it as cleanup.

Google Play is optional for direct APK testing. For Play internal, build the staging store AAB with `testflight` (the profile name denotes store distribution, not an Android destination), verify its ID, then obtain explicit internal-upload authorization. Owner creates/selects the Play app and completes any required initial manual upload per current Play/EAS rules, selects the existing tester group, and supplies scoped managed submission credentials. `submit.internal.android` is restricted to track internal and draft status; final tester availability requires the owner's Play review/rollout action. Use `eas submit --platform android --profile internal --id <verified-build-id>`, never production track or auto-submit. Record processing/availability separately. Do not publish publicly.

## iOS preview and TestFlight

Ad hoc preview requires an existing paid Apple team and registered dedicated device UDIDs in the provisioning profile. After explicit build approval, run the analogous `build --platform ios --profile preview`. Verify build identity/profile and let authorized testers install through the private internal distribution page; no simulator build can establish physical iPhone acceptance.

For TestFlight, obtain approval for the specific app/team/tester group and upload, then build `--platform ios --profile testflight`. Record the exact IPA build ID, approved bundle ID, actual archived CFBundleVersion, source SHA and artifact hash. Configure an ignored private submit profile containing the owner's real `ascAppId` and selected managed credentials; there is deliberately no fabricated iOS submit identity in committed `eas.json`. Submit that exact verified build ID using the approved submit profile. Do not use `--latest`, `--auto-submit` or the combined initialization/build/submission shortcut. Apple upload success is not TestFlight availability: wait for processing, export-compliance resolution and intended group's installable build. External tester review may be required; use only the authorized group. No public App Store release.

## Required installed-device smoke

Use dedicated synthetic accounts and owned fixtures. Record OS/API, device model/type, app ID/version/build ID, SHA, locale, font scale, network state, actual install path and pass/fail evidence separately for Android and iPhone. Verify login, PKCE/recovery callback, secure persistence after kill/relaunch/background, logout/account switching, revoked-session denial, inventory and explicit booking/retry/conflict/cancel/reschedule, cross-tenant access denial, offline recovery, safe areas/keyboard, Greek/English and VoiceOver/TalkBack. Permission-denied notifications must remain usable; do not activate real delivery. AI stays disabled and budget0.

The existing `.maestro` definitions use development deep links and have not executed on devices. Use the approved installed development ID with those definitions, or review staging-specific callback/link substitutions for a staging app; never count a mismatched scheme/Expo Go host as passing. Do not reset storage/keychain or modify a personal account. Save only redacted screenshots/logs, no sessions or private artifacts in Git/CI. A failed gate blocks distribution expansion and Stage1.8 completion.

References: [EAS internal distribution](https://docs.expo.dev/build/internal-distribution/), [monorepos](https://docs.expo.dev/build-reference/build-with-monorepos/), [upload exclusions](https://docs.expo.dev/build-reference/easignore/), [iOS submission](https://docs.expo.dev/submit/ios/), [Android submission](https://docs.expo.dev/submit/android/), [TestFlight](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/).
