# PR24 product readiness audit

Updated 2026-12-24. Latest auth/Settings/keyboard/security follow-up: [native stability](PR24_NATIVE_STABILITY.md); [current manual SQL/device commands](PR24_TESTING_COMMANDS.md). Historical verification below remains scoped to its recorded run. Scope: implemented product only; existing draft PR24, no merge/deployment. Initial checkout includes uncommitted admin/MFA work, preserved. Development target independently confirmed as `pdraombytacqqseueuvf` / rantelio, healthy. The baseline findings and workflow trace below describe the repository before these fixes; final dispositions follow. No production-readiness or physical-device acceptance claim.

## Confirmed defects, in execution order

| Priority | Defect and root cause | Evidence / affected path |
|---|---|---|
| P1 | Published businesses cannot edit profile/location or any photos without withdrawing their listing. Status is used as both publication state and edit permission. | Installed `require_draft_owner`, `require_media_owner`, `save_business_profile`; native onboarding/photo editors and web editor/wizard duplicate draft-only checks. Operations remain independently editable. |
| P1 | Simply permitting published uploads would lose approved photos and leave replacements without a review action. Replacement deletes the old attachment; unique indexes allow only one photo per kind/professional, and approval is coupled to initial publication. | Installed `commit_business_media`, `commit_professional_photo`, `decide_business_publication`; admin business actions allow approval only when pending. Requires a reviewed SQL change, not removal of moderation. |
| P1 | Optional description blocks resumption and initial publication. The existing proposal is not installed. | Installed `profile_ready` requires 20 characters; shared `onboardingStep`, web wizard readiness, HTML `required/minLength`, legacy profile progress, and native review repeat that requirement. |
| P1 | Web onboarding does not generate a provisional public slug or normalize bare website domains, unlike native. | `WizardProfile` clears pending slug but requires manual input; `saveProfile` bypasses shared `prepareProfile`. |
| P1 | Web wizard reports saved after reloading without comparing intended profile/operation values to the authoritative response. A successful RPC plus a stale reload can clear the pending operation and input. | `wizard.tsx` `perform`, `saveProfile`; native already uses `profileSaveMatches` / `assertPersistedOperation`. |
| P2 | Web final-stage Save & exit cannot exit: it searches for a form although review has none. Read-only profile stages can hit the same dead end. | `wizard.tsx` `finish`. |
| P2 | Web hub hides business creation once an account has any membership; customer-mode link goes to Account and can throw on denied local storage. | `business/hub.tsx`; native hub already offers creation and Home navigation. |
| P2 | Native hub can retain a prior actor's selected business state until async preference read finishes. Authorization still checks memberships, but shared memberships can select the previous actor's preference. | `business-hub.tsx` unscoped `selected` state. |
| P2 | Generic web profile errors label network/reload failures as forbidden; onboarding profile errors discard useful validation details. | `business/editor.tsx` catch; `wizard.tsx` catch. |
| Verification blocker | Installed objects and migration ledger differ: professional-photo and extended-hour functions exist, but history ends at `20261214120000`. | Read-only installed catalog and 55 migration rows; earlier history-only reconciliation proposal remains separate. Never replay these migrations blindly. |
| Verification blocker | Existing uncommitted MFA QR fix has prior evidence but must be included in current-head verification. | `PR24_ADMIN_MFA.md`; original changes preserved. |

P1 denotes a high functional blocker, not a confirmed authorization exploit. No exposed public table without RLS was found. Storage bucket is private with explicit restrictive anon/authenticated denial, 5 MiB limit, JPEG/PNG/WebP restrictions. Existing media API validates live owner/session, professional association, file decoding and cleanup. Those boundaries must remain.

## Workflow trace and coverage

| Workflow | Actual implementation / assessment |
|---|---|
| Registration/login/recovery/session | Shared auth contracts + adapters; native AuthProvider/SecureStore and auth routes; web cookie session/action routes. Expected-actor and live database checks remain authoritative. Native same-session onboarding save mounting already corrected. Provider email delivery/deep links and physical session restoration need device acceptance. |
| Modes / multiple businesses | Shared post-auth destination, native professional resume and per-user preference keys, web resume bridge + hub/account links. Confirmed web hub and actor-scoping defects above. Membership authorization is checked independently of preferences. |
| Seven onboarding stages | Profile → location → services → professionals → hours/breaks/leave/extensions → booking preferences → review. Native uses persistent editor drafts, request receipts, batch schedules and exact readback. Web has identified parity/save/exit defects. Installed description rule is an explicit backend blocker. |
| Published management | Calendar, operations, insights, customers, reviews and notifications route through tenant checks. Profile/photos blocked as above; fixing only the UI cannot solve this. Native hands management calendar/advanced operations to configured web origin; an absent/temporary endpoint remains a device acceptance dependency. |
| Photos | Native picker/manipulator and web preparation → media API → reservation → private Storage → attachment → canonical readback. Owner approval status and replacement lifecycle require SQL redesign before published editing is enabled. HEIC picker, crop and WebView behavior are physical-device gates. |
| Services/professionals/schedules | Canonical operational RPCs, receipts, association validation and reservation guards. Batch schedules include explicit extension authorization. Hours editor and exceptions are existing functionality; no second scheduler added. |
| Public discovery/profiles | Canonical marketplace/catalogue/public projections and shared filters; draft/disabled eligibility remains database-controlled. Explicit synthetic routes are separate previews, not live-product defects. District matching was already corrected on PR24. |
| Favorites/customer settings | Actor-bound account commands, persistence, invalidation and review eligibility. Existing shared/native/browser suites cover these; do not substitute preview favorites for real persistence acceptance. |
| Booking/appointments | Canonical availability and transactional booking lifecycle, durable idempotency/recovery, contact isolation, business-first locks, cancellation/reschedule. Preserve all existing conflict/race tests; real-backend acceptance is separate from route fixtures. |
| Administration | Admin membership + live AAL2, bounded origin/actor-checked API, state-checked audited actions. Existing QR rendering/cleanup fix preserved. Current UI cannot review pending published media/profile changes: a complete change must supply a real review surface. |
| UI/themes/accessibility | Shared semantic tokens and platform controls, separate synthetic preview surfaces. Current fixes target broken flows before visual changes. Browser narrow/light/dark checks cannot establish safe areas, keyboard, picker permissions, touch behavior or DOM card behavior on iPhone. |

## Batches and gates

1. Web save/navigation parity and account-scoped hub state; add regression tests before changes. No SQL required.
2. Prepare and validate optional-description/publication-readiness SQL and published-update lifecycle without changing installed schema. Published updates must keep current public content/booking status while edits await review; admin must be able to inspect and decide changes. Install only after founder manual confirmation.
3. Run meaningful local verification once after focused fixes; distinguish local fixtures, installed authenticated API/Storage checks, GitHub remote-head CI, and physical-device checks. CI for unpublished edits cannot be claimed. Repository `AGENTS.md` requires explicit authorization before pushing.

Roadmap remains 18/21; this audit does not advance launch/pilot stages.

## Prepared fixes and remaining installation boundary

- Shared exact profile/operation readback now gates web and native save success. Pending inputs/operation identity survive failed or uncertain responses. Web profile normalization generates slugs and accepts bare website domains. Optional marketing description is removed from presentation gates; the canonical backend change still requires installation.
- Web final-stage exit, additional-business creation and customer Home navigation are repaired. Native selected-business preference is scoped to the current actor. Network/validation errors retain actionable context.
- Published profile edits stage a private revision; published photo replacements preserve the approved attachment while awaiting independent live-AAL2 review. New admin review actions inspect the actual revision/media and reject stale decisions and tenant conflicts. Routine edits preserve public content and bookings. This is **prepared SQL-dependent functionality**, not an installed-backend success claim. Old installations keep safe read-only published profile/photo controls until the capability is present.
- Manager service/professional/schedule writes reuse existing validated operation receipts. Owner-only account association, booking settings and extended-hour approval remain protected. Rollback tests exercise both permission branches.
- The native workspace now supplies Dashboard, Calendar, Team and More, with native appointment details/create/reschedule/cancel/status, day/week/month queries with pagination, professional/service assignments, reused profile/location/photos/hours/breaks/leave/settings editors, saved preview/publication, customers, analytics, reviews, invitations/access and notifications. Recovery fences and opaque management markers preserve existing booking protections. Staff access remains read-only where the existing contract requires it.
- Management browser handoffs in `business-hub.tsx`, `business-onboarding.tsx` and `native-push.tsx` now use native routes. Remaining external actions are explicit customer contact/website and OS directions in public profiles. The existing scoped interactive card is not an embedded dashboard. Platform moderation remains the existing web admin console.
- Final parity review added calendar service/status and analytics location/professional filters, repeat-customer rate, customer recency/upcoming state and native history-detail navigation. Review-response input clears only after exact authoritative readback; a regression covers stale readback and retry. Greek labels and empty-string children in workspace/photo controls were corrected after browser evidence exposed the Expo error overlay. The new browser fixture now validates the business appointment contract rather than supplying customer-only fields.
- Web/native booking confirmation adapts the supplied printer with authoritative appointment data, EUR/Europe-Nicosia, actual assignment state, cash/no-payment wording and a nonfiscal label. Persisted one-time consumption precedes lazy loading. Finite 2.3-second printing and optional tear stop on navigation/background/reduced motion; saved appointments render a static confirmation. Native haptics use six finite light pulses, one success signal and an optional stronger tear. Printing cannot issue a booking request.
- Web tear cleanup uses the current animation disposer on unmount, including its visibility/reduced-motion listeners. The focused browser regression pauses tear, navigates Home, checks that captured listeners/animations are gone, and returns to a static appointment without another booking mutation.

Detailed route mapping and the complete **unchecked** [physical iPhone checklist](PR24_NATIVE_RECEIPT_ACCEPTANCE.md) cover themes, keyboard/safe areas, permissions, HEIC, account/tenant transitions, all management flows, booking races, animation lifecycle and accessibility.

## SQL handoff — manual installation only

Execute complete files in this order; both are transaction-wrapped. No migration replay or history repair is included:

1. [onboarding-optional-description.sql](../supabase/proposals/onboarding-optional-description.sql), SHA256 `768be18addd6759055bd492b8cd83fda909a9db33a24fefb9daebff7285d978d`.
2. [published-business-updates.sql](../supabase/proposals/published-business-updates.sql), SHA256 `a936f5b671fa441fd18959e32391c43771135ef4ac70d6ada7c85cd46efca0c5`.

`node scripts/product-updates-sql.ts --rollback` compiled both proposals and passed **16/16** checks inside rollback on the pinned development project: optional description, exact readback, public-content preservation, owner/manager/foreign-tenant boundaries, independent AAL2 review, idempotent audit, stale revision, approved/pending photo lifecycle and withdrawal/republication. Original tables/functions/ACLs/history remained unchanged after rollback. [Evidence](evidence/product-readiness/proposal-rollback.json). Simulated SQL identities do not establish HTTP/MFA acceptance of an installed change.

A third, independent least-privilege proposal is now prepared; use the [current three-file installation order](PR24_TESTING_COMMANDS.md). After the founder manually installs and confirms these exact files: inspect installed capabilities/ACLs/advisors, regenerate database types, and perform real authenticated published-profile/media/review acceptance. Existing professional-photo/extended-hour objects must not be replayed to repair ledger drift.

## Verification and release gates

| Kind | Result / limits |
|---|---|
| Local full verification | `npm run verify` PASS: lint/typecheck, **461 shared tests (67 files)**, **230 native tests (38 suites)**, web build, all-platform Expo export, compatible dependency check and **Doctor20/20**. Pinned Node24.22.3/npm11.19.1. The subsequent web teardown-only correction also passed targeted lint/tools types, rebuilt web and7 focused booking browser cases before the final108-case run. Five compatible Expo patch pins updated after the current SDK map rejected the previous pins; `expo-haptics58.0.8` added. |
| Bundle exposure | `npm run test:auth:exposure` PASS across **244** public web/mobile artifacts; no credential values emitted. |
| Installed real backend | `node scripts/product-readiness-acceptance.ts --installed`: **15/15 PASS** using supported Auth, actual application HTTP/RPC/private Storage, two-owner isolation, profile/operations reload, all three photo kinds, booking idempotency/conflict and management reschedule/cancel/recovery. Invocation-owned synthetic fixtures removed; original protected table hashes preserved. [Evidence](evidence/product-readiness/installed-acceptance.json). Privileged fixture publication is setup, not admin-MFA acceptance. Email delivery was not tested. |
| Real admin MFA | Existing `node scripts/admin-mfa-browser.ts` PASS: QR decoding, interrupted enrollment replacement, actual six-digit TOTP, durable AAL2 and AAL1/replacement denial; owned factor removed. [Prior fix](PR24_ADMIN_MFA.md) preserved. |
| Proposed SQL | **16/16 rollback only** as above. No proposal installed. |
| Browser regressions | `npm run test:e2e`: **108/108 PASS** in one final complete run (4.1 minutes), including native filters/navigation/save/preview and web tear navigation cleanup. Earlier fixture/selector failures were corrected without weakening assertions. Synthetic transport fixtures are distinct from installed-backend evidence. |
| GitHub CI | Founder authorized commit/push on2026-12-24. Current-head CI results are recorded on draft PR24 after publication; previous remote-head CI does not verify local changes. |
| Physical iPhone | **NOT RUN / NOT ACCEPTED**. Complete checklist linked above. Permanent application API origin/native distribution also remain release gates. |

Read-only inspection found **53 public/private tables, 180 functions, 21 RLS policies, zero public tables without RLS and 55 migration rows**. Storage is private and raster-only. Supabase critical security/performance/health advisors returned no issues. Warning groups remain for intentional executable SECURITY DEFINER APIs (12 anon/38 authenticated) and **disabled leaked-password protection**. Do not blanket-revoke canonical APIs; project-owner password-protection remediation remains open.

`npm audit --omit=dev --json` reports **0 critical, 13 high, 21 moderate** dependency advisories. Remaining paths include `plist` in Expo tooling and `domutils` in CSS/SVG parsing; exposure triage and compatible upstream fixes remain release gates. Incompatible major downgrades suggested by npm were not applied. [Security summary](evidence/product-readiness/security-summary.json). These unresolved gates preclude a production-readiness claim.

Skills used: systematic-debugging for confirmed root causes; verification-before-completion for evidence boundaries; Supabase for installed catalog/security/rollback checks; Expo native-ui/ui/router/animation for native parity and lifecycle, and upgrade only for the confirmed SDK patch-map failure. No unrelated skill installation or roadmap expansion.
