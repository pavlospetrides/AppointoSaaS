# D0.2.1 final hosted verification — 2026-12-14

The founder-approved migration was installed once on `pdraombytacqqseueuvf`. Final acceptance uses the installed RPCs. PR [#22](https://github.com/pavlospetrides/AppointoSaaS/pull/22) remains draft; founder acceptance is pending. No merge, app deployment, purchase, Stage 1.8 modification or D0.3 work.

This report supersedes the pending-installation statements in [the original implementation report](D021_PROFESSIONAL_ONBOARDING.md). Its older hybrid evidence remains historical, explicitly mocked at the new RPC boundary.

## Approved installation and preservation

Exact file: `supabase/migrations/20261213220000_professional_onboarding.sql`.

SHA256 of the approved, committed LF bytes:

```text
2b7a109e468a2c0b408778ea183ee4b17b2edd032407b41201af9453107eb56b
```

Before applying, checked the checksum, pinned project, 53-entry history, 54 protected table count/hash baselines and 24 canonical function definition hashes. Guarded `db:preview` reported only this migration; guarded `db:apply` installed it once. History is now exactly the previous 53 entries plus `20261213220000 / professional_onboarding`. Previous migrations were not replayed. The local preservation-only Auth allowlist was refreshed with the existing 12 accounts; no accounts or permissions were changed for that refresh.

SQL adds a forced-RLS private receipt table and public/private `save_onboarding_operation` and `get_onboarding_readiness` functions. Receipt writes wrap existing authorized canonical mutations in one transaction, serialize on the business lock and recheck live actor/session/owner access before replay. Readiness reuses profile, inventory and working-window functions. There are no changes to existing canonical definitions, booking validation or publication rules. The completed **49 rollback-only SQL assertions** and **396 shared tests** were reused rather than rerun locally.

Immediately after installation, **all 54 protected table baselines and 24 canonical definitions matched**. After all synthetic journeys and cleanup, **53 whole tables still match**, including Auth users/sessions/identities, all tenant records and all **51 AI reservations**. All **118 original `private.abuse_windows` rows** also match their original hash. Browser navigation added exactly two anonymous marketplace quota buckets (windows `29953887`, `29953891`); these were retained, not deleted to force equality. Final count is 120. Scheduler nonces in `private.notification_invocations` are explicitly outside this stable-data comparison. See [installation](evidence/d021-hosted/database-installation.json) and [final preservation](evidence/d021-hosted/final-preservation.json).

AI remains disabled and its budget zero. Generated public database types were regenerated from the installed schema; `db:types:check` passes. Database advisors report **No issues found**. Forced RLS, no anonymous execution and no direct authenticated receipt reads were checked on the actual installed schema.

## Actual acceptance results

| Execution | Passed | What it proves |
| --- | ---: | --- |
| Installed RPC / two PostgreSQL connections | 32 | Service/staff duplicate requests actually block on the first connection, return the same result and create one record. Changed payload, failed mutation, cross-tenant/forged actor, revoked membership and revoked actual Auth session checks pass. Canonical booking and published management checks below also pass. |
| Web browser against hosted Supabase | 28 | Generated-link verification, automatic routing, seven steps, persistence, logout/login/reload resume, pending publication, owner price/staff edits, Greek dark narrow layout, recovery precedence and existing confirmed-account setup. |
| Expo browser against hosted Supabase | 12 | Seven steps, explicit existing-account recovery, logout/login/reload resume, solo qualifications, three Monday intervals/two breaks, independent staff hours/time off, pending submission and mode switching. |
| Focused web mode journey | 3 | Same verified account switches to customer Account and back to the authorized hub; the actor-bound UX mode persists. |

These **75 checks** call actual installed endpoints. The web lost-response test forwards a real mutation, drops its successful HTTP response, then retries the same installed receipt; it does not fabricate a response. The final Expo run has no readiness interceptor. JSON reports and 16 screenshots are indexed in [hosted evidence](evidence/d021-hosted/README.md).

Professional registration metadata and signup request validation retain their earlier automated coverage with mocked Auth endpoints. Actual hosted verification uses the approved development generated-signup-link process with synthetic accounts, not SMTP delivery or a real registration email. UI selection, generated-link confirmation and resulting routing are exercised. No real email-delivery claim is made.

Published operational management and booking use an invocation-owned synthetic business set to published **only inside a transaction ending in ROLLBACK**. It is never committed as publicly discoverable. Actual persisted pending-business browser edits are reloaded separately. No founder business or real moderation record is changed.

The booking fixture uses Monday **09:00–12:00, 13:00–15:00, 16:00–19:00**, Sunday closed, staff **09:30–11:30, 13:00–14:30, 16:30–18:00**, duration 30 minutes and buffers 10/10. Canonical search/calendar APIs respect both breaks, buffers and staff hours. Staff leave removes offers without marking the business closed; location closure marks it closed. New prices and changed location/staff hours affect new offers. Existing confirmed bookings retain their status and price snapshot. A conflicting schedule edit raises `RESERVATION_CONFLICT`; it never silently cancels the booking. Published owners can add/edit/deactivate an unbooked service, edit staff qualifications, change schedules and booking policy, and reread the saved records.

## Corrections and focused security review

Published/pending profile and location steps now explain the existing web moderation workflow and suppress unusable Save controls. Published owners can unpublish through the existing profile editor, edit the draft and submit again; pending profiles follow the existing review process. Native web handoffs require a separately authenticated browser session and contain no token. Native profile/schedule/exception saves now show confirmation after an authoritative reload. Explicit entry into the web business hub records the actor's business-mode UX choice.

Reviewed actual verified-session and owner boundaries, replay authorization after revocation, transaction atomicity, fixed search paths, private table grants, cross-tenant IDs, actor-bound pending operations, same-origin/CSRF web mutation handling, private response caching and token-free handoffs. Installed tests rejected stale actors, cross-tenant replay, inactive memberships and revoked Auth sessions. No unresolved critical/high finding was identified in this changed scope.

Receipts retain actor/business/request UUIDs, a request digest, minimal returned entity ID/policy version and timestamp. They do not store raw forms, contact details, passwords or tokens. They remain personal operational metadata, grow with operations and have no automatic expiry. Existing identity soft-deletion behavior is preserved. No destructive retention was introduced; any future retention/hard-deletion policy needs a separately designed replay horizon and privacy review. Local pending-save payloads remain actor-bound and clear only after a definitive result. Credential scanning passed across 198 generated public artifacts and 39 staged files without printing secrets.

Focused native wizard regression: **7/7**, including published-profile control suppression, pending retry and split schedules. Lint, workspace types and the Next production build pass; the native export used for hosted browser acceptance succeeded. Full shared/native/browser CI runs on the final pushed commit; CI endpoint/component mocks remain separate from the hosted acceptance above. Physical Android/iPhone, native Keychain process restart and real SMTP delivery remain untested. Expo browser execution and Android/iOS exports do not establish physical-device behavior.

## Preview and existing-account recovery

In this isolated checkout, use pinned Node **24.22.3** / npm **11.19.1** and the existing ignored public environment files, pointed at the approved development project:

```powershell
npm.cmd run dev --workspace=@rantelio/web -- --port 3101
# In a second terminal:
npm.cmd exec --workspace=@rantelio/mobile -- expo start --web --port 8083
# Optional Expo Go preview on a supported device, not yet acceptance-tested:
npm.cmd run dev --workspace=@rantelio/mobile
```

Web: `http://localhost:3101`; Expo browser: `http://localhost:8083`. The recorded hosted Expo acceptance used the exported static web bundle served locally on port 8083 to avoid Metro development-server instability.

Sign in with the existing confirmed account. From Profile/Account choose **Set up my business**; existing owners use **Continue business setup** or their business hub. Save/Exit, reload or sign in later to resume the authoritative draft. Use the customer/business switch to retain the same account. No new registration, password change or role promotion is needed.

Actual acceptance commands (create and clean up invocation-owned synthetic fixtures; development credentials stay ignored):

```powershell
node scripts/onboarding-hosted.ts --installed
node scripts/onboarding-browser.ts --hosted
node scripts/onboarding-native-browser.ts --hosted
node scripts/onboarding-mode-browser.ts
# Read-only comparison with the retained original ignored baseline:
node scripts/onboarding-hosted-preservation.ts .tools/d021-hosted-preflight.json
```

Do not rerun the migration. Original rollback-only evidence remains valid and is retained; no redundant rollback suite was run after installation. Founder acceptance remains the delivery gate; PR stays draft.
