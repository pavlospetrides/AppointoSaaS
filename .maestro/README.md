# Native core flow definitions

Stage 1.7, 2026-12-05: these definitions have **not run on Maestro, an emulator, a simulator or a physical device**. YAML parsing is separate from Maestro command validation and device acceptance. Expo exports, React Native component tests and mobile-browser tests do not establish native installation or device behavior.

The flows exercise the actual Expo Router screens and current English accessibility labels:

| Definition | Required result |
|---|---|
| `01-synthetic-booking.yaml` | A deep link selects synthetic service/staff/date/time, reaches an explicitly uncommitted review with its commit control disabled, and retains a usable selection after Back. |
| `02-incomplete-review.yaml` | A fresh process opening review without a draft asks for a selection and does not invent a review or commit control. |
| `03-invalid-auth-callback.yaml` | An unsupported implicit-token callback shows the existing invalid-auth message; its deliberately invalid values cannot create a session. |

No flow submits a real booking, calls AI, signs up, changes a password, resets application storage/keychain, or enables a delivery provider. `stopApp` restarts the process to isolate its in-memory synthetic draft; it preserves stored data. Use a dedicated signed-out development installation containing no preserved personal account. Do not run these flows on a personal production installation. The app starts in English; do not restore an authenticated account's persisted locale into this test installation.

## Prerequisites and local commands

On the inspected Windows host, `Get-Command adb,emulator,java,javac,maestro,xcrun,xcodebuild` found none of those tools. `ANDROID_HOME`, `ANDROID_SDK_ROOT` and `JAVA_HOME` were absent. Standard SDK/JDK/Maestro locations were absent; a focused Windows PnP inventory found no Android ADB or Apple mobile device entry. Without ADB, this is **no discoverable usable device**, not proof that no phone is physically attached. No toolchain or driver was installed.

Current `apps/mobile/app.json` declares the `rantelio-dev` scheme but does not declare `android.package` or `ios.bundleIdentifier`. Supply the actual application ID of an existing local development build as `APP_ID`; do not invent or permanently configure release IDs for this QA task. A Metro export is not an installable APK/IPA. An Expo Go host has a different app ID/deep-link format; these definitions target a development installation that owns `rantelio-dev://` and must not silently be counted as Expo Go coverage.

Once an authorized local Android SDK, Java 17+, Maestro, matching installed development app and test device are available, record the output of:

```powershell
java -version
maestro --version
adb devices -l
emulator -list-avds
maestro list-devices
```

Choose the device deliberately, then use its actual ID and app ID (examples contain placeholders):

```powershell
maestro --device '<device-id>' test -e APP_ID='<installed-development-app-id>' --format JUNIT --output .tools/stage17-maestro-android.xml --test-output-dir .tools/stage17-maestro-android .maestro
```

On a macOS host with Xcode and an installed development app, inventory `xcodebuild -version` and `xcrun simctl list devices available`, then run the same local flows with the selected simulator ID and actual bundle ID. Handle any initial OS deep-link confirmation explicitly before running. Keep Android emulator, iOS simulator and physical-device results separate. Do not use Maestro Cloud, AI analysis, EAS/cloud builds, WSL or Docker for this task.

Record app/commit/build version, OS/API version, actual target type, screen size, locale/font scale, Maestro version, per-flow results and failures with redacted evidence in `docs/QA.md`. Actual UI hierarchy can differ from component-test labels, especially combined radio labels, disabled state and OS back controls; inspect and correct selectors on the target before claiming success. Do not replace assertions with optional taps to conceal failures.

## Additional device acceptance still required

| Area | Dedicated synthetic-account scenario and observable result |
|---|---|
| Auth/recovery | Login, kill/relaunch, background/foreground refresh, verified recovery link, logout and revoked-session denial; secrets stay in SecureStore and private UI clears on account change. |
| Booking | Create an owned fixture booking with explicit confirmation; double tap, interrupted response/restart recovery and competing slot; one durable result, no duplicate; cancel/reschedule preserves transactional conflict handling. |
| Private account | Account switch/favorites/support/privacy export boundaries, recent-auth denial, deletion request confirmation; no other actor's cached records. Use only owned disposable fixtures and coordinate cleanup with the hosted QA owner. |
| Administration | Revoked tenant membership and removed AAL2/factor deny privileged work even after foregrounding; do not promote preserved accounts. |
| Notifications | OS permission denied/granted, token registration/removal on dedicated fixtures, logout/account switching and deep-link routing; keep email/push provider delivery disabled. Actual delivery remains unverified. |
| Resilience/accessibility | Airplane mode and recovery, keyboard covering controls, safe areas, orientation policy, 200% font, VoiceOver/TalkBack focus and Greek/English labels; no false success or accidental mutation. |

These are pending test cases, not claimed executed results. Keep OpenAI disabled and the database budget at zero throughout; the core flows need no model response.

Official references checked on 2026-12-05: [Windows/Java installation](https://docs.maestro.dev/maestro-cli/how-to-install-maestro-cli), [CLI options](https://docs.maestro.dev/maestro-cli/maestro-cli-commands-and-options), [deep links](https://docs.maestro.dev/reference/commands-available/openlink), [selectors](https://docs.maestro.dev/reference/selectors), [scrolling](https://docs.maestro.dev/reference/commands-available/scrolluntilvisible).
