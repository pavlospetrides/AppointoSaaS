# D0.2.1 professional signup and business onboarding

**Historical implementation report.** The exact migration was subsequently approved and installed once on 2026-12-14. Its final unmocked hosted acceptance, preservation delta, installed types/advisors and remaining limitations are in [D021_FINAL_HOSTED](D021_FINAL_HOSTED.md). Pending-installation statements and hybrid results below describe the earlier pre-installation checkpoint.

Local implementation on `fix/professional-onboarding`; permanent hosted installation and founder acceptance remain pending. No merge, deployment or D0.3. Stage 1.8 is preserved on its separate checkout. The branch starts from merged PR #21/main `b32cf8eb962aed006bdc48627bba8c04348199a0`, containing verified D0.2 `3fca364`.

## Root causes and corrected journey

`AuthScreen.submit` in `apps/mobile/src/features/auth.tsx` discarded its `owner` selection: signup metadata contained only display name and locale. Web `AuthForm` in `apps/web/src/features/account.tsx` omitted a form name on its account-type select; `POST` in `apps/web/app/auth/actions/route.ts` likewise omitted intent. Both callbacks and login flows defaulted to booking return or customer Account. Mobile `OnboardingScreen` collected only a name and two hardcoded category UUIDs; web `BusinessOnboarding` collected only name/category before redirecting to a dashboard.

Before: select Professional → authentication succeeds → customer Account, with no durable professional setup journey.

After: validate customer/professional selection → persist `onboarding_intent` as non-authoritative Auth UX metadata → verify email → resolve fresh verified identity and active business access → resume an owned draft, choose an authorized business, or enter the business hub. Customers retain Account. Recovery has priority; legitimate validated booking/invitation returns take priority over the default professional destination. Failed/stale access never supplies a professional redirect. Tokenless callback restoration uses a verified existing session; web recovery restoration additionally checks its signed, session-bound recovery ticket.

Shared functions: `registrationMetadata`, `resolvePostAuthDestination`, `getPostAuthDestination` in `packages/api-client/src/auth.ts`. Metadata, query strings, local mode/progress and recovery markers never establish business authorization. Active memberships and the existing verified-session checks remain authoritative. Default-entry restoration respects the actor's explicit customer-mode choice.

## Seven functional steps

| Step | Saved behavior |
| --- | --- |
| 1. Business information | Name, permanent category taxonomy, unique slug, description and public contact. Existing actor-serialized `begin_business_onboarding` creates/resumes one authorized draft. |
| 2. Business location | City, district, address and optional supplied coordinates; Europe/Nicosia. Existing profile/location RPC; no invented coordinates. |
| 3. Services & pricing | Named services, description/category, validated integer EUR cents, duration, buffers, active state and locations; saved record editing/deactivation. |
| 4. Your team | Solo/team choice, public staff profiles, qualifications and locations. Explicit owner account linking remains separate from bookable staff identity and secure employee invitations. |
| 5. Opening hours & schedules | Seven days, closed days, multiple working intervals/breaks, copy-day actions, separate assigned staff schedules and explicit copy from location. Optional business closures/staff time off with existing DST validation. |
| 6. Booking preferences | Explicitly save/confirm lead time, horizon, cancellation cutoff and slot interval; supported defaults are disclosed. |
| 7. Review & submit | Saved profile/services/qualifications/schedules/policy summary, missing configuration, authenticated preview and existing publication request. No automatic verification or publication. |

Web uses focused wizard modules under `apps/web/src/business`, the existing operational forms, `/api/onboarding` and `/business-hub`. Native uses `business-onboarding*`, `business-hub` and the shared caller-JWT adapters. Both expose Back, Save/Continue, Save/Exit and authoritative resume. Failed saves do not advance. Optional web schedule/exception tabs isolate edited forms; native retains drafts per schedule target and captures pending multi-record saves before reloading.

New service/staff/exception/settings requests persist an actor/business-bound request UUID and exact validated payload before sending. Uncertain replies retain that request for replay after interruption; actor locks and matching-key cleanup protect other tabs. Definitive validation rejection permits correction. Profile/schedule replacements reuse the existing idempotent replacement semantics. Existing business draft creation already has actor serialization and is reused unchanged.

Owner hub actions use the receipt-safe wizard for operational editing, including after publication submission. Existing manager/staff authorization and web tools remain available. Native handoffs to web use ordinary URLs and explicitly require a separate authenticated browser session; no tokens enter links.

## Exact migration for separate approval

File: `supabase/migrations/20261213220000_professional_onboarding.sql`

SHA256 (LF bytes, preserved by `.gitattributes`):

```text
2b7a109e468a2c0b408778ea183ee4b17b2edd032407b41201af9453107eb56b
```

The additive migration creates private `onboarding_operation_receipts` with forced RLS and no direct client/service-role table grants. The actor/business/request UUID key stores a SHA256 request digest and returned entity ID/policy version, without raw forms, contacts, passwords or tokens. The owner-only `save_onboarding_operation` wrapper validates the expected actor and live membership before replay, takes the existing business lock, rejects changed requests reusing a key, invokes the canonical public mutation RPC and stores the result in the same transaction. Existing reservation validation, assignment rules and membership boundaries remain intact. Failure rolls back both mutation and receipt.

The owner-only `get_onboarding_readiness` projection reuses `private.profile_ready`, `private.booking_inventory` and canonical weekly working-window unions. It distinguishes structural setup (including enough continuous time for duration and buffers) from temporary appointments, holidays and time off. It does not replace the availability engine, change moderation, alter existing publication requirements, backfill records, grant roles, enable delivery or activate AI.

Existing reused RPCs: `begin_business_onboarding`, `get_owner_business`, `save_business_profile`, `get_operational_workspace`, `save_operational_service`, `save_operational_staff`, `replace_weekly_hours`, `save_operational_exception`, `remove_operational_exception`, `save_booking_settings`, `request_business_publication`, and canonical taxonomy/booking reads.

The new public RPC signatures are represented locally in database types. Drift verification against a permanently installed hosted schema remains pending approval. Receipts contain private actor IDs/digests and follow existing soft-deletion identity preservation; there is no automatic expiration or destructive retention. Their access/retention remains a review concern before future hard-deletion/retention changes.

## Actual verification and limits

| Evidence | Actual outcome / boundary |
| --- | --- |
| Existing installed-RPC defect | Controlled rollback-only reproduction: repeating a NULL-ID create generated two distinct invocation-owned services. |
| Exact proposed migration | **49 SQL assertions passed** inside one transaction ending in `ROLLBACK`. Replay/conflict, invalid retry, actor/tenant/role/session denial, staff/services, exceptions/policy, split hours, duration/buffers and readiness tested. |
| Hosted preservation | **21 table hashes/counts unchanged** after rollback; Auth users/sessions, tenant data, all **51 AI reservations**, disabled AI/budget0 and **53 installed migrations** preserved. Both new RPCs/table confirmed absent after rollback. |
| Shared tests | Reuse the completed **396/396** full shared/tool run. Later focused registration-action tests pass **5/5**, including tokenless session restoration and recovery-proof rejection. |
| Native components/router | Completed full run **139/139** across 28 suites. Later focused auth/model run **9/9** includes two added tokenless-callback cases and a three-interval/two-break case. SDK/network boundaries are mocked. |
| Web browser | **28 hybrid checks passed**: actual generated-link verification, sessions, all seven steps, existing canonical RPC persistence, login/reload resume, staff time off, policy, pending publication, owner service/team editing, customer recovery and recovery precedence. |
| Browser fixture boundary | **Only `/api/onboarding`** is intercepted: readiness and replay receipts are UI fixtures forwarding actual canonical hosted operations. These browser receipts are not proof that the new RPC is permanently installed; exact SQL is tested separately in rollback. |
| Expo browser | **7 checks passed** with actual generated-link verification, password login, taxonomy, owner draft/profile/location RPCs, reload and later-login resume, and authorized business hub. Only `get_onboarding_readiness` is a fixture. No permanent migration or physical device claim. |
| Layout/build | Greek/dark/narrow browser checked, screenshots indexed below. Lint and all-workspace TypeScript pass. Next production build and Android/iOS/web exports pass; later source edits receive focused verification. |

Browser generated links do not send email. Registration UI and validated signup requests are covered separately at the mocked Auth boundary. Real SMTP delivery, physical Android/iPhone, native Keychain restart and full unmocked browser calls to the new RPC remain unverified. Multi-connection replay of the uncommitted migration cannot be exercised from a second connection; business-lock serialization was reviewed statically. A fully unmocked installed-schema smoke/type-generation check requires separately approved permanent installation. No existing test assertion, retry or timeout was weakened.

Focused review found and corrected cross-tab request-key overwrite/cleanup, schedule-plus-exception remount loss, stale-actor presentation, and canceled initial-restoration races. The review retained authoritative live role/session checks, fixed callback origins, CSRF/same-origin bounded web mutations, no-store private responses and client secret separation. No known unresolved critical/high security finding was identified in this changed scope; this is not a production-readiness certification.

Screenshots/provenance: [evidence index](evidence/d021-onboarding/README.md), [web results](evidence/d021-onboarding/browser-results.json), [Expo-browser results](evidence/d021-onboarding/native-browser-results.json). Final public-artifact exposure scan passed **198 artifacts**, including Hermes bundles; no private credential value was printed.

## Existing-account recovery and previews

Sign in with the already confirmed account. From Profile/Account choose **Set up my business**; existing owners choose **Continue business setup** for their authorized business. No new registration, account conversion, email/password change or bulk promotion is needed. Customer capabilities remain available through the explicit customer-mode switch.

From the isolated checkout, with pinned Node 24.22.3/npm11.19.1 in PATH and ignored local public environment files:

```powershell
npm.cmd run dev --workspace=@rantelio/web -- --port 3101
npm.cmd exec --workspace=@rantelio/mobile -- expo start --web --port 8083
# Actual rollback-only verification; never a permanent apply command:
$env:RANTELIO_DEVELOPMENT_ENV_FILE = 'C:/Users/Pavlos/Documents/appointoSaaS/AppointoSaaS/.env.local'
node scripts/onboarding-cloud.ts --rollback-only
# Hybrid web acceptance, invocation-owned generated links; no SMTP:
node scripts/onboarding-browser.ts --generated-links-and-fixture-approved
node scripts/onboarding-native-browser.ts --generated-links-and-fixture-approved
```

Do not run `db:apply` or permanently install this migration without separate founder approval of the exact filename/checksum. Commit/push and draft PR are authorized; merge/deploy/D0.3 are not. Stage progress remains18/21; Stage1.8 remains separate/PARTIAL-BLOCKED.

Skills used: systematic debugging, planning/worktree/TDD and verification guidance; Supabase for auth/RLS/transaction boundaries; Expo guidance for native routes/forms; React best practices for the web. Independent agents were reused for auth/native/SQL work before the pause; resumed integration adds no new agents.
