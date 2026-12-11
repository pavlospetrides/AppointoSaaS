# Native installation and distribution

## Current no-purchase decision

Continue Stage1.8 on the same branch/PR19. Keep Vercel Hobby unchanged and defer hosting until commercially eligible hosting is approved. No paid team, trial, subscription, Apple membership or Google Play registration. Prioritize direct **Android internal APK testing**. Prepare iOS Simulator testing without membership; physical-device/TestFlight distribution remains a separate gate. No build, upload, signer or device execution is claimed.

## Prepared paths

| Profile/path | Artifact | Requirements |
|---|---|---|
| android-internal, extends development | Standalone internal APK, no submission | Actual EAS project/account, existing keystore and verified free quota plus zero-charge execution scope if using EAS |
| Explicit local Android target | Local APK via Expo/Android Studio | Approved app ID, SDK/JDK/device and reviewed signing; no EAS or Play account required |
| ios-simulator, extends development | Unsigned Simulator .app/archive, never a device IPA | Mac/Xcode to run it; EAS identity/quota only if using cloud builds; no Apple membership |
| Local Xcode Personal Team | Personal iPhone test installation | Existing Apple Account, Mac/Xcode and capability review; not TestFlight/ad hoc distribution |
| Existing preview/TestFlight/production profiles | Device/store artifacts | Deferred unless appropriate existing signing/team access and separate authorization are available |

All development/internal paths use CPU Clinic / rantelio `pdraombytacqqseueuvf` explicitly, with shared-development-preview mode. Keep AI disabled/budget0, email/push/retention off and the shared scheduler intact. No Supabase creation, reset, replay, seed, Auth replacement, key rotation or cleanup of preserved data/51 reservations.

Proposed internal app identity is com.rantelio.app.dev, Rantelio Dev branding, rantelio-dev callbacks; it remains unconfigured pending approval. Do not invent EAS UUIDs/signing credentials. Profiles are standalone without expo-dev-client, dotenv/OTA updates off and push registration false. Local builds require an approved app ID but no EAS UUID; EAS jobs still require actual approved project/account access.

## Development origin without paid hosting

Vercel hosting is not required for compilation. Auth/inventory/booking use the pinned Supabase Cloud backend. Public media and web adapters need a reachable instance of the existing Next app: run it locally and review the actual development origin into the registry. No host is selected automatically and no public tunnel/service is created.

Android physical-device profiles reject loopback. Select a device-reachable development origin and matching EXPO_PUBLIC_SITE_URL. Android release cleartext HTTP and iOS transport-security behavior must be checked on the actual native build: do not assume LAN HTTP works, ignore certificate errors or weaken production TLS. Any development-only transport exception requires review for the chosen host before building; this remains an outstanding runtime-network gate. Only iOS Simulator can use approved host loopback, normally http://localhost:3000 on the Mac running Next.

Preserve existing Supabase Site URL/redirect settings and sessions. Any exact additive native callback correction requires an inspected authorized mutation; no broad allowlist or global Site URL replacement.

## Android internal APK procedure

1. Confirm internal app ID, reachable development origin and signing owner. Use a dedicated test install/device. APK signing is required even though Google Play is not. Record source SHA, package, version/versionCode, signer fingerprint and artifact SHA256 privately. No Play listing/service account or EAS Submit is needed.
2. Local route: provision the approved Android SDK/JDK/Android Studio/ADB toolchain. This Windows host has no detected adb/java/javac, no ANDROID_HOME/ANDROID_SDK_ROOT/JAVA_HOME and no standard SDK directory. Nothing was installed. Do not use eas build --local on Windows or introduce WSL/Docker; Expo documents Windows local EAS builds as unsupported.
3. Use a clean shell with EXPO_NO_DOTENV=1, EXPO_PUBLIC_APP_ENV=development, EXPO_PUBLIC_BACKEND_MODE=shared-development-preview, the exact approved Supabase URL/publishable key/site origin and push registration false. Set RANTELIO_LOCAL_NATIVE_TARGET=android; leave EAS_BUILD/EAS_BUILD_PROFILE unset. No server/provider credentials. After the registry contains the approved app ID/origin, run `node scripts/verify-environment.ts mobile` from root. It makes no network call and needs no EAS UUID. From apps/mobile, `npx expo run:android --variant release` can generate/build the native project after toolchain/signing configuration is reviewed; verify the actual signer. Generated native trees/keys stay ignored. This command has NOT run here.
4. Optional EAS route: only after actual project identity, existing keystore, adequate free build quota and explicit zero-charge execution scope are verified, run from apps/mobile `npx --yes eas-cli@24.12.1 build --platform android --profile android-internal`. Verify current CLI help/compatibility first. No --platform all, auto-submit, paid worker, quota overage or upgrade. Adding a profile does not authorize creating an account/project or cloud job.
5. Before any upload inspect archive file names; exclude .env/private tools/signing files/database archives. Verify the resulting APK's app ID, exact build/source ID, signer, version and SHA256. An Expo export or signed download URL is not installation evidence. Keep artifact URLs/credentials private.
6. On the deliberately selected device, an authorized operator can use `adb -s <device-id> install -r <verified-apk>` or install from the private trusted download. Verify package/signature compatibility first. Never uninstall a personal app, clear its storage/keychain or revoke valid signing to resolve a failure.
7. Run existing synthetic Maestro definitions only on the matching development scheme/app ID; they do not book anything and remain unexecuted. Then use only invocation-owned fixtures for auth/relaunch/logout, offline recovery, inventory and explicit booking/retry/conflict/cancel/reschedule, owner authorization and Greek/English/accessibility smoke. Never use existing customer inventory, AI or real delivery.

## iOS without membership purchase

The ios-simulator profile sets ios.simulator=true and prepares an unsigned Simulator artifact, requiring no Apple Developer membership. A Mac/Xcode/Simulator is still required to run it; Windows cannot establish that acceptance. Cloud Simulator jobs still consume EAS quota and require actual account/project access and explicit zero-charge execution scope. The prepared command, only after those prerequisites, is `npx --yes eas-cli@24.12.1 build --platform ios --profile ios-simulator`. Do not submit a Simulator artifact or select an unrelated latest build.

For local Mac compilation, set the public development variables above with RANTELIO_LOCAL_NATIVE_TARGET=ios-simulator, leaving EAS_BUILD/EAS_BUILD_PROFILE unset. Require an approved app ID, not an EAS UUID. Run offline preflight, then `npx expo run:ios` with the selected Xcode Simulator and local Next app. Simulator loopback refers to that Mac host. A Simulator .app cannot be installed on a physical iPhone.

Apple supports an existing Apple Account's Personal Team for local personal-device testing in Xcode. Profiles expire after7days and require rebuilding/reinstalling; capability limits apply. Review this project's entitlements, including notifications, before asserting compatibility. Do not automatically remove capabilities, accept agreements, enter passwords/MFA, revoke keys or change signing. This optional route is not TestFlight/ad hoc tester distribution. [Apple Personal Team guidance](https://developer.apple.com/help/account/basics/about-your-developer-account).

TestFlight/ad hoc distribution needs suitable existing Apple team/membership/App Store Connect/device provisioning access. No such access is claimed verified; if absent these gates stay deferred. No membership purchase, store record or submission is requested now.

## Evidence and outstanding gates

Before claiming execution record device type/ID, OS/model, app ID/version/build ID, source SHA, artifact SHA256/signer, selected origin, install result and every smoke outcome with redacted evidence. Keep Android emulator, iOS Simulator and physical Android/iPhone results separate. Exports/component/browser tests do not establish native installation or signing.

Outstanding: approved internal identity/reachable origin and transport settings; actual toolchain/signing/device access or verified existing EAS project/free quota/execution scope; real compilation/installation/smoke; existing Apple signing/team access if later pursuing device distribution. Commercial hosting and isolated staging/restore rehearsal remain deferred gates. Progress18/21; no Stage1.9/production.

References: [APK profiles](https://docs.expo.dev/build-reference/apk/), [iOS Simulator builds](https://docs.expo.dev/build-reference/simulators/), [local build limitations](https://docs.expo.dev/build-reference/local-builds/), [upload exclusions](https://docs.expo.dev/build-reference/easignore/). Guidance checked; no build/install execution implied.
