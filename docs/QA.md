# Stage 1.7 release candidate QA

Stage 1.7 is **COMPLETE at 18/21**: canonical technical acceptance and implementation CI passed. Implementation `ff19c44f75538344ff083eac4cc2b6f48ba89061`: [push CI](https://github.com/pavlospetrides/AppointoSaaS/actions/runs/48604414183) and [PR CI](https://github.com/pavlospetrides/AppointoSaaS/actions/runs/48604485756). Delivery: [PR #18](https://github.com/pavlospetrides/AppointoSaaS/pull/18); subsequent documentation-only head CI is reported on the PR. This document distinguishes technical QA from production and Stage1.8 authorization.

## Prerequisites and environment

PR [17](https://github.com/pavlospetrides/AppointoSaaS/pull/17) is merged, including reviewed head `0f6b01e583620d929f80828b2d5fa2fcc23166c2`. Dedicated branch `feat/stage-1.7-qa-performance` starts from main `1cac00a85fbbe7304e275c97d2d8127144973c3a`. PR CI47534663904 and push CI47534632911 passed; current main [CI47549792139](https://github.com/pavlospetrides/AppointoSaaS/actions/runs/47549792139) passed before implementation.

Local verification uses Windows/PowerShell and repository-local Node24.22.3/npm11.19.1, prepended to each command's PATH. Default global Node24.11.1/npm11.6.2 is not used for acceptance. Initial baseline `npm ci` passed (1502 installed packages,1517 audited;22 moderate findings). Final clean installation after required SDK alignment installed1504/audited1519; audit25 moderate, zero high/critical (23 moderate omit-dev). Existing untracked skill files remain excluded.

Only founder-authorized CPU Clinic/rantelio development `pdraombytacqqseueuvf` is in scope. No reset, Docker, production deployment, paid provider calls, real delivery or destructive retention is authorized. Historical AI evaluations remain unchanged.

Final handoff read-only preservation also passed (`.tools/stage17-preservation-handoff.log`): original47 plus separately recorded six durable privacy hashes, all51 AI reservations and disabled flags unchanged; scheduler active with successful execution2026-12-10T17:36:00.017Z. The six-table baseline starts2026-12-10T09:29:48.520Z and does not attest to earlier state.

## Acceptance matrix

| Area | Evidence / state |
|---|---|
| Original data preservation | Final `node scripts/stage17-preservation.ts` passed:original47 exact table hashes plus6 supplemental durable privacy-table hashes;51 retained AI reservations unchanged. AI off/budget0,email/push/retention off;scheduler active with actual recent successful cron run. Supplement starts2026-12-10T09:29:48.520Z after earlier owned cleanup; it is not evidence of those six tables at stage entry. Original Stage1.6 snapshot remains unchanged. |
| Migration history/types/advisors | Final `node scripts/db-cloud.ts verify` exit0:890 assertions in22 SQL suites,51 matching migrations,generated types match,advisors No issues found. No Stage1.7 migration or database query optimization. |
| Clean build baseline and final | Original baseline308 shared/tool and42 native passed. Final clean npm ci installed1504/audited1519 packages; complete npm run verify exit0:all lint/types,369 shared/tool,42 native,Next production build,Android/iOS/web exports,SDK compatibility,Doctor20/20. |
| Browser | Complete final npm run test:e2e exit0:95/95,all original89 plus6 new regressions. First93/95 failure reproduced the2 mobile reload defects; focused3/3 then final95/95 pass without weaker assertions/retries/timeouts. A separate local Metro process-exit attempt and diagnostics are retained below. |
| Hosted product flows | Actual administration/insights78,notifications58,Auth28,Next/Expo authentication15,generated-link signup/recovery28,business/Storage54,operations52,customer accounts49,held-session review3,marketplace28,customer booking/calendar96,privacy functional80,late authorization13 andprivacy browser/setup25 all passed. Real sessions/MFA, actual signedcron-to-Edge delivery and invocation-owned cleanup are distinct from transport-fixture browser tests. No real email/push delivery. |
| Concurrency/integrity | Original56 booking checks,21 cleanup/exclusion checks and15 new checks passed on actual independent hosted connections; canonical scheduler/booking engine retained. Exact47-table preservation passed afterward. |
| Performance | Corrected baseline261 RPC requests and completed same-method final261 each had zero errors/rate limits. Production Next/Expo-static54 navigations plus actual browser offline/throttled loads passed. Valid measurements retained without unnecessary repeats; before/after and raw reports in PERFORMANCE.md. |
| AI quality | Historical actual calls51, expanded strict24/41,holdout12/16,observed canonical offers19/19 unchanged. New deterministic development41/41; recorded sequential replay35/39 (35/41 conservative),controlled intended-prior replay39/39;mock DTO fidelity12/12. No new live calls. |
| Independent offline cases | Frozen independent25 first-run22/25 (88%):95% target unmet, no tuning after inspection. Ten further independently authored cases remain sealed for a separately authorized future gate. See AI.md and new evaluation JSON. |
| Dependencies/security | Compatible minimatch11.0.10 patch plus required exact SDK58 alignment/log-box deduplication; final compatibility/Doctor pass. Fresh audits25 moderate/23 omit-dev moderate,zero high/critical; earlier22/20 retained historically. New css-what findings and bounded reachability review in SECURITY_AUDIT.md. No unresolved important application finding. Credential scan passes47 staged files and187 public artifacts with no values emitted. |
| Frozen Edge checks | Both functions pass pinned Deno2.9.6 `check --frozen`, without provider calls. |
| Device capabilities | RecheckedDecember10:no discoverable adb/emulator/Maestro/java/javac/xcrun/xcodebuild,configured Android/JDK environment or usable enumerated mobile device. Three Maestro YAML definitions parse; no native execution or command-schema acceptance claimed. See .maestro/README.md and local stage17-device-capabilities.log. |

## Evidence handling and operating gates

Actual logs and unredacted local configuration stay ignored under `.tools/stage17-*`; committed evidence must contain no credentials or real personal records. Synthetic fixtures are invocation-owned and cleaned narrowly. Shared anonymous abuse counters and scheduler replay nonce activity are operational data, not disposable fixtures; any observed drift must be reported rather than reset.

Final acceptance requires the complete suite, meaningful review of significant changed code, exact preserved data/AI accounting checks, disabled AI/budget0/email/push/destructive-retention gates and operational in-app scheduler. Technical QA completion does not close physical-device, live AI quality, staging, pilot, legal, supplier, backup/restore or operational gates.

## Defects and bounded corrections

- Mobile applied public marketplace filters existed only in component state. Network retry retained them, but application reload silently reset them. Both new timeout/HTTP503 regressions reproduced this. Validated explicit Apply/Reset now updates `discovery` route state; invalid/unsubmitted drafts remain local. Pagination remains local and reload returns to the first page with the same constraints. No authenticated data is newly persisted.
- The new AI grammar initially allowed contradictory AM/PM/daypart and simultaneous clear/set to erase a stated lower time bound. Independent local reproductions exposed both. Focused failing-then-passing regressions and independent rechecks now reject these as ambiguity, preserving prior state. No fabricated availability or autonomous mutation is added.
- Older acceptance cleanup predated notification delivery/consent/admission records. Narrow owned-fixture cleanup now removes only records belonging to the invocation's verified synthetic users/businesses; transactional append-only trigger handling is restored before commit. No preserved account or shared counter cleanup is authorized.
- Two measurement harness errors are retained as failed evidence: a mobile-only route selected against Next and a ten-day calendar query outside the existing seven-day bound. Correcting harness inputs did not weaken application validation or establish a product speedup.
- One compatible tooling patch removes an affected minimatch instance; residual transitive advisory counts and incompatible upstream-major requirements remain documented in SECURITY_AUDIT.md.
- Two shared-contract barrel exports were extensionless while the repository's Node24 TypeScript tools require explicit `.ts` paths. The actual customer-booking runner reproduced the import failure; both exports now follow the existing explicit-extension convention, and the full hosted booking/calendar runner passes96 checks.
- The December10 Expo compatibility map superseded the December5 baseline pins. Final verification correctly stopped rather than ignoring that check. Required exact SDK58-compatible patch/minor pins and the matching Jest preset were aligned; a subsequent Doctor failure exposed the older direct log-box pin, which is now deduplicated at58.0.16. Focused compatibility and Doctor20/20 passed before repeating the final clean suite for the changed dependency tree. Failed compatibility/duplicate runs remain preserved. No forced downgrade, check suppression or timeout change.

## Executed hosted command matrix

All commands use the pinned development guard, real independent actor sessions and only invocation-owned fixtures. Logs remain in `.tools/stage17-*`; failed import/directory/benchmark harness attempts remain preserved separately rather than overwritten as success.

| Command | Passed checks |
|---|---:|
| `node scripts/auth-cloud.ts` | 28 |
| `node scripts/auth-web.ts` | 15 |
| `node scripts/auth-email.ts --generated-links-approved` | 28 |
| `node scripts/business-cloud.ts` | 54 |
| `node scripts/operations-cloud.ts` | 52 |
| `node scripts/customer-account-cloud.ts` | 49 |
| `node scripts/customer-account-cloud.ts --session-race` | 3 |
| `node scripts/marketplace-cloud.ts` | 28 |
| `node scripts/booking-cloud.ts` / `cleanup` / `stage17` | 56 / 21 / 15 |
| `node scripts/notifications-cloud.ts` | 58 |
| `node scripts/admin-insights-cloud.ts --browser` | 78 |
| `node scripts/customer-booking-cloud.ts --business-calendar --reuse-build` | 96 |
| `node scripts/privacy-cloud.ts` / `--late-authorization-only` / `--browser-only` | 80 / 13 / 25 |

`qa-hosted-product.ts` shares owned frontend processes for the first five runners; subsequent runners own and stop their frontend processes. Privacy functional/late/browser cases deliberately use fresh separate fixtures: the functional suite intentionally exhausts quotas and revokes/deletes its subjects. Reusing them for a later good-path browser flow would invalidate the test, so no quota reset or abuse-control bypass was introduced. Legacy harnesses were migrated to current explicit search, eligible real inventory, protected manual-contact RPC, registered-directory privacy, canonical AAL2 moderation and confirmed privacy-request contracts; current application constraints and original assertions' security intent were retained.

Independent review found and independently rechecked both AI broadening corrections, ran61 focused hybrid/benchmark tests, inspected exact owned cleanup and server environment isolation, and reviewed the actual customer49/session-race3/business54 evidence. No unresolved critical/important finding remained in that focused review. The coordinator additionally inspected the two explicit-extension exports and the manual-contact/current-directory harness change against the successful96-check run. This is a bounded code/evidence review, not penetration testing or native-device certification.

## Network, accessibility and platform boundaries

The original browser suite covers explicit booking confirmation, uncertain network outcome/reload recovery, duplicate/idempotent requests, stale prices/slots, session expiry/revocation/account switch, empty/error states, keyboard navigation, Greek/English, light/dark and narrow layouts with axe checks. Six new web/mobile marketplace cases exercise held responses, timeout aborts and HTTP503, preserve compound filters through retry/reload, and require a useful loading state with no stale bookable cards. Transport-fixture tests are distinguished from actual hosted connection and browser acceptance.

The production lab uses real Chromium offline mode after hydration and150ms/200000Bps-down/100000Bps-up shaping with cache disabled. Its offline inventory is explicitly synthetic and locally available; it does not claim an offline hosted booking succeeded. Production artifacts, resource counts, JS heap observations and labLCP/CLS are measured; native OS memory/rerender profiling, field Core Web Vitals and representative INP are unavailable. No caching/header/session safeguards were relaxed.

| Platform evidence | Status |
|---|---|
| Android/iOS/web JavaScript exports | Final exports passed on the SDK58-aligned dependency tree |
| React Native component/router tests | Final42/42 passed |
| Expo web in Chromium | Actual hosted auth/UI suites and complete final browser suite passed |
| Android emulator | Unavailable; no Android SDK/ADB/JDK/emulator installation or installed development build |
| iOS simulator | Unavailable on this Windows host; no macOS/Xcode/simulator |
| Physical Android | No usable enumerated device/toolchain; not executed |
| Physical iPhone | No usable enumerated device/toolchain; not executed |
| Maestro definitions | Three parsed YAML definitions; actual native command/selector behavior unverified |

Stages1.8–1.9 must record actual app/build/OS/device versions and execute SecureStore/login/recovery/restart/logout, explicit booking/duplicate/conflict/interruption/reschedule/cancel, privacy/account switch, notification permission/deep links, keyboard/safe areas/200% font and Greek/English VoiceOver/TalkBack on actual native targets. These unresolved device gates block production readiness. No signing account, cloud build or paid developer resource was acquired.

One post-SDK browser attempt passed68 tests before the local Expo development server exited1; the remaining27 failed with connection-refused errors, not reproduced UI assertion defects. Windows crash/resource events provided no definitive cause. Read-only exit/RSS diagnostics kept the same8GiB cap and test timeouts:focused3/3 and the full mobile53/53 passed, followed by the unchanged original-configuration full95/95 run. No application exception was reproduced and no speculative fix, retry setting or resource-limit increase was applied. The failed log/traces remain in `.tools/stage17-e2e-metro-exit.log` and `.artifacts/stage17-metro-exit`; diagnostics remain local. This is a recorded development-server limitation, not a claimed diagnosed production defect. Final Greek/dark narrow web/mobile screenshots were visually inspected in addition to automated axe/keyboard checks.

Final evidence: `stage17-install-final.log`, `stage17-verify-final.log`, `stage17-e2e-final.log`, `stage17-db-final.log`, `stage17-preservation-release.log`, frozen `stage17-deno-{ai,notifications}.log`, `stage17-exposure-final.log` and the final dependency JSON reports. Historical AI raw/scored Git blobs and frozen runtime source hashes were independently compared unchanged; the22/25 holdout was not rerun or retuned during final acceptance.

## Remaining release gates

AI stays disabled: independent language target88% is insufficient for activation; fresh live-model evaluation and provider/legal approval require separate authorization and spending. Real email/push/domain delivery, native physical tests, staging/environment separation, restore rehearsal, founder/professional legal and corporate copy approval, supplier transfers/retention/backup windows, manual rights fulfillment and incident ownership remain open. No Stage1.8 work, merge or production deployment is part of this stage.

## Skills actually used

Repository skill routing/session setup; brainstorming and written planning to apply the already-authorized scope; parallel agents for disjoint offline-AI/hosted-QA/security tasks; TDD and systematic debugging for genuine regressions; Supabase for guarded hosted work; repository Expo Router guidance plus current official documentation for route recovery; focused repository security guidance and independent review; verification-before-completion and development-branch finishing. No web/native performance optimization skill was needed because no measured bottleneck justified a product query/framework change.
