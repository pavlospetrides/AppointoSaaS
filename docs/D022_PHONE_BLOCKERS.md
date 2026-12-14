# D0.2.2 Step 5 and card follow-up

PR #23 remains **draft and not founder-accepted**. The founder reported the original failures on an iPhone. The checks below establish the corrected code and hosted browser behavior, not acceptance on that phone.

## Reproduced defects and corrections

The weekly editor marked targets dirty synchronously but saved a React-state snapshot captured by an earlier render. A regression that delivers a time callback and Continue before another render saved **09:00 instead of the entered 10:00**. Draft collection now reads the latest target values synchronously; React state supplies the rendered view. Functional day updates preserve other same-turn edits. Switching professional/location remounts the picker editor while retaining each independent week. Unmounted native pickers ignore delayed callbacks.

Previously, a successful RPC reply was sufficient to clear drafts and show Saved. Continue did not require every professional's week, and resume considered any staff hours sufficient. Continue now validates each active professional/location, names the professional and day for invalid hours/breaks, collects hidden and visible dirty targets into the existing atomic batch, reloads authoritative data and compares every canonical interval before clearing recovery or proceeding. A transport success without matching persisted rows cannot announce Saved or advance. Edits arriving during a save are retained. The server's existing readiness requirement is also checked; it is not weakened.

There is one Save & continue action for Step 5. The redundant Save and Save schedule controls are removed there. Save & exit can persist partial progress; resuming remains on Step 5 when any required professional is missing hours. The earlier same-session Auth revalidation fix remains, with sign-out and revoked-owner late-navigation tests.

The card previously awaited optional logo session lookup, download and FileReader conversion **before rendering its DOM component**. Metadata and saved preferences now render a native initials preview and initialize the original interactive card immediately. Optional logo work is asynchronous, bounded and cancelled on blur/scope changes. A bounded, 60-second memory cache is keyed by actor and business, refreshed from owner RPCs and cleared on logout or failed Auth validation. Late previous-account/business responses cannot paint the current card.

The DOM shell incorrectly used the customizable card background/text as application colors. Application palette tokens now control the WebView/container, document/body, editor and flip controls. Card background, text, pattern, strap and logo remain independent. Theme changes do not reload metadata or reset the saved palette. Original rope integration, dragging, swinging, ring, buckle, flipping and reduced-motion/lifecycle handling remain.

## Verification

| Check | Result and boundary |
|---|---|
| Native component tests | **174 passed, 31 suites**. Includes native picker callback adapters with the OS component mocked; no physical picker claim. |
| Shared/tool tests | **417 passed**. Includes a failing-before/passing-after recovery test for two professionals with only one saved schedule. |
| Static checks | Repository lint and workspace typechecks passed; affected native/domain/tools checks repeated after the final edits. |
| Bundling | Fresh Next production build and Android/iOS/web exports, including bundled DOM entry points, passed. SDK compatibility and Doctor **20/20** passed. |
| Credential scan | **204 public artifacts** passed; no credential values emitted. |
| Actual installed hosted acceptance | **42 passed**, using the real Expo-browser UI, Auth, installed RPCs, media endpoint and Storage. [Results](evidence/d022-followup/native-browser-results.json). |
| SQL after UI | Exactly **6 location intervals and 18 staff intervals** match all three entered professional weeks, including both daily breaks. [Direct SQL values](evidence/d022-followup/persisted-intervals.json). |
| Security/integrity | Actual failed-batch rollback, no successful receipt on failure, concurrent/idempotent retries, cross-tenant/forged-actor rejection, revoked-owner/session rejection and confirmed-appointment protection pass. Published booking probes run only inside ROLLBACK. |
| CI | Final revision's verification and browser workflows are linked from [PR #23 checks](https://github.com/pavlospetrides/AppointoSaaS/pull/23/checks). CI browser fixtures remain distinct from hosted acceptance. |

Component tests cover the example independent Monday–Friday and Tuesday–Saturday schedules, repeated switching, same-turn edits, daily breaks, failure retention, holiday reloads, partial exit, reconciliation, Step 6/back navigation and recovery. The hosted UI enters separate Monday/Tuesday schedules for three professionals, compares their exact SQL rows and verifies reload, holidays, actual availability and booking conflicts. Dropped replies happen **after real commits**; preference and batch transports are not mocked.

Two preliminary hosted attempts were not complete passes: the first reached 21 checks before the local production server rejected the unconfigured browser origin; the second reached 24 checks before a warm-navigation locator matched an inactive retained screen. The final run uses the repository's existing loopback development API configuration and targets visible controls. No CORS/authentication code, assertions or timeouts were relaxed. All attempts cleaned only their owned fixtures and passed preservation checks.

## Card timing and screenshots

One local Expo-browser sample with real hosted RPCs measured **725 ms to the initials/native preview and 748 ms to the first DOM frame**, from document navigation. Warm client navigation measured **861 ms to the cached preview and 877 ms to a DOM frame**, including browser automation actionability/route-transition waiting. These are observations, not a latency guarantee or evidence of iPhone WebView performance. [Raw stages](evidence/d022-followup/card-browser-timings.json).

The native development screen reports timing stages for Auth readiness, metadata, preferences, native/cached preview, optional logo session/download/conversion, WebView load, DOM mount, physics and first frame. Optional logo stages may complete after the sampled frame. The original one-minute iPhone delay has not been fully measured on hardware; the **1–2 second physical-device target and near-instant warm reopening remain unverified**.

- [Light mode](evidence/d022-followup/native-browser-14-card-light.png)
- [Dark mode, identical saved card colors](evidence/d022-followup/native-browser-15-card-dark.png)
- [All seven steps, solo/team and card evidence](evidence/d022-followup/README.md)

## Data preservation and delivery

The final invocation preserved **54 protected table hashes**, all original quota rows and all **51 AI reservations**. Two additive anonymous marketplace quota buckets were retained and documented, not deleted. Existing founder accounts, drafts, bookings and preferences were not edited. [Preservation](evidence/d022-followup/native-browser-preservation.json).

Focused security review confirmed that caches and late responses remain actor/business scoped, Auth failure clears private cache state, and no credentials cross the DOM boundary. Schedule writes retain verified expected-actor checks, live hosted authorization, atomic canonical writes and idempotent receipts. No SQL/migration/grant change, migration replay or installation was performed. History remains 55. The previously installed migration remains `supabase/migrations/20261214120000_business_setup_preferences.sql`, SHA256 `63ae243bc4dbed0d86ecc0f61b76c79c427f592b27809c6f30389c082679e796`. Existing advisor findings remain documented in [the earlier hosted report](D022_FINAL_HOSTED.md); they were not represented as resolved by this client correction. AI and Google Geocoding remain disabled.

Changed code is confined to the weekly editor/validation/recovery, picker adapter, shared resume progress, card loading/cache/theme and their tests/acceptance tooling. See [phone commands and checklist](D022_PHONE_ACCEPTANCE.md). These are JavaScript/DOM changes with no new native dependency; a matching existing SDK58 binary can reload them. No merge, deployment, D0.3 or Stage1.8 work.

Skills: systematic-debugging and test-driven-development for reproductions; Supabase for pinned hosted verification/preservation; brainstorming/planning and Expo DOM guidance for the supplied requirements; verification-before-completion for the delivery evidence. No agents were spawned.
