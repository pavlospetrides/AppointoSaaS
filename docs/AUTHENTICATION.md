# Authentication and tenant authorization — Stage 0.3

The only backend is CPU Clinic / rantelio, `pdraombytacqqseueuvf`, for synthetic development records. PR #2 was verified merged into main at `63742ce953fc7557462be17189a54d53405acc4c`. No production environment, Docker, deployment or appointment engine is introduced. See STATUS for the current gate; implementation is not proof of acceptance.

## Configuration and launch on Windows

Use the repository-pinned Node/npm. Copy each application's `.env.example` to its ignored `.env.local`; supply only that project's publishable key. Never copy the root database URL or privileged Supabase key into either public configuration. Web additionally requires a server-only `RANTELIO_AUTH_COOKIE_SECRET` with at least 64 random hexadecimal characters; generate it locally using Node crypto. `NEXT_PUBLIC_SITE_URL` must match the browser origin (development: `http://localhost:3000`).

Run `npm run dev:web` and `npm run dev:mobile` (Expo Go/development client), or `npm run dev:mobile:web` for the separate Expo browser preview. Missing or incorrect public configuration disables authentication; it never creates a mock session. GUI booking, calendars and inventory still use the labeled preview adapter. Authenticated business workspaces continue to label their operational contents as synthetic previews.

## Web sessions

Next.js uses `@supabase/ssr` with per-request clients, HttpOnly cookies, SameSite=Lax, HTTPS Secure cookies, no-store responses and server-validated `getUser()`. The proxy refreshes cookies; each protected page also fetches live database access. `/account`, `/onboarding`, real UUID `/dashboard/:businessId` routes, and `/admin` enforce server authorization. Unauthorized tenants/admins receive 404. `/dashboard/demo` and `/preview/admin` expose only static synthetic GUI fixtures, with no privileged data or operations.

All auth mutations use the same-origin JSON `/auth/actions` route, an 8 KiB streamed body limit and generic translated errors. Supabase access/refresh tokens never enter browser JavaScript or localStorage. Password recovery requires an actual verified recovery OTP (or PKCE recovery exchange) and a short-lived HttpOnly HMAC ticket bound to that session token. Normal sign-in cannot create that proof. Logout and successful password recovery clear the ticket and revoke the current session. A new password requires a fresh login.

## Mobile sessions and deep links

The official Supabase SDK uses PKCE, Expo Crypto random bytes/SHA-256 when native Web Crypto is unavailable, React Native URL polyfills and Expo SecureStore. The encrypted storage adapter chunks Unicode values below historical Keychain item limits, writes an inactive buffer and commits its manifest last. Parallel refresh writes are serialized; partial writes preserve the last committed session, missing chunks fail closed, and logout removes both buffers. Expo browser previews use sessionStorage; this is not the native storage implementation.

AppState starts automatic refresh only while active and stops it in the background. Queued auth validations carry a generation guard and are cancelled on sign-out/unmount, so stale events cannot restore access. A normal sign-in clears prior in-memory recovery proof; only a verified recovery callback enables the recovery flow. Restoration validates the user online and then fetches live access; network errors do not fabricate an offline identity. Protected account/onboarding screens wait for restoration and redirect unauthenticated sessions. Native device restart/Keychain verification must be distinguished from SDK recreation and mocked native module tests.

Callbacks accept only the expected app URL (`rantelio-dev://auth/callback`, or the current Expo development URL) or same-origin web callback. Supported inputs are a PKCE code or a signup/recovery token hash. Implicit access/refresh-token fragments are rejected. Web fragments are removed immediately. Return destinations are restricted to application paths. Invitations use `/invitations/accept#token=…`; redemption holds the token only in screen memory. Reopen the invitation after leaving that screen or completing verification elsewhere.

## Approved synthetic email development flow

The founder explicitly approved the Supabase Admin generated-link development flow on 2026-12-01, for synthetic accounts only. `node scripts/auth-email.ts --generated-links-approved` passed **28 actual hosted assertions** across Next and the Expo application browser preview: supported signup, unverified-login rejection, successful verification, single-use verification and recovery links, recovery callbacks, recovery-session logout, old-password rejection and successful new-password login. Email confirmation was checked enabled before and after the flows. Both invocation-owned synthetic accounts were deleted afterward. Links, token hashes and passwords stayed in process/browser memory and were not printed, saved or emailed. No actual email delivery was verified; no paid SMTP or remote confirmation setting was configured.

The final-review harness now uses the current platform origin for both callback types and requires the same origin at password update, logout and recovered-password login. The Expo iteration runs on port8081, signs in through its actual form, and confirms browser-side Supabase password-update/logout/password-login requests with zero calls to the Next authentication handler. The prior 24-assertion run had a hardcoded recovery origin and did not prove Expo recovery; it is superseded by this corrected 28-assertion run. No application authentication defect was discovered by the corrected run.

The regular app registration/recovery forms call hosted Auth. SMTP/template and redirect allowlist configuration are not silently changed. Actual external email delivery is a separate unverified integration. Development-generated links must never be enabled as a public confirmation bypass or used with real accounts.

## Live roles and SQL boundary

Three new forward migrations extend the immutable foundation:

- `20261130230930_authentication_roles_invitations`: private platform admins, hashed invitations, verified-user helpers, profile trigger, narrow RLS and five RPCs.
- `20261130234103_authentication_session_liveness`: live `auth.sessions` checks for hosted JWT session IDs; expired/revoked sessions cannot retain database authorization. Administrator SQL role tests without signed JWTs exercise RLS separately.
- `20261130234556_deferred_owner_constraint_authority`: the private, non-callable deferred owner trigger checks invariants with definer authority after an RPC returns; clients receive no direct inventory writes.

Profiles are created only by the Auth-managed trigger; display name/locale do not confer roles. Authenticated verified customers may select only their own profile and update approved profile columns. Active membership rows govern tenant reads on every statement; staff private schedule reads are limited to their own linked staff record. Manager/owner schedule reads remain tenant scoped. Revoking a membership or trusted platform-admin row changes authorization immediately, without a JWT role refresh.

`begin_business_onboarding` atomically creates the caller's own draft plus owner membership, with a caller lock and idempotent in-progress draft reuse. It cannot grant ownership of an existing tenant. Use fictional development names. Full business/location setup belongs to Stage 0.4.

`create_business_invitation`: owners may invite managers/staff; managers may invite staff. Tokens contain 256 random bits; only a SHA-256 digest is stored. The one-time response supports manual fragment-link sharing and does not claim email delivery. `redeem_business_invitation`: verified live Auth email must match, the invitation must be unused/unexpired and its inviter must still hold the required role. Business/invitation locks serialize concurrent redemption and membership insertion in one transaction. No invitation grants owner/admin status. `revoke_business_member` cannot revoke owners; managers can revoke staff only.

All exposed tables force RLS. Invitations and `private.platform_admins` have no direct client grants. Private security-definer functions have empty search paths and narrowly reviewed execution privileges. Direct scheduling/inventory/membership writes and private business-media access remain forbidden. Platform admins can be provisioned/revoked only by trusted privileged database operations on `private.platform_admins`, with a `provisioned_by` audit label; there is no public self-provisioning RPC or UI. Tests provision only invocation-owned synthetic users and clean them afterward.

## Verification commands

`npm run db:verify` checks migration history, both rollback-only SQL suites and available advisors. `npm run db:types` regenerates actual hosted public types; `db:types:check` checks drift. `npm run test:auth:cloud` creates/cleans explicitly marked invocation-owned synthetic fixtures and verifies real SDK sessions, roles, concurrent invitations, revocation and expiry. `npm run test:auth:web` requires the local web app and tests real hosted login, cookies and protected routes with no traces/screenshots/saved sessions. `node scripts/auth-email.ts --generated-links-approved` runs the founder-approved synthetic email-flow acceptance checks against both running applications (ports3000/8081). `node scripts/check-auth-exposure.ts` checks actual production public artifacts against privileged values without printing them.

`npm run verify` and `npm run test:e2e` retain the existing regression checks. The founder-deferred Stage 0.1 mobile favorites-after-reload assertion remains unchanged. Never disable it or claim a clean full browser run when it fails. See STATUS for actual counts and limitations.

The Cloud tooling rejects all database connection query parameters except a single approved sslmode, then enforces the pinned CA/TLS itself. The base 16 tables plus invitations are allowlisted. Additional Auth fixtures require server-controlled app metadata and a constrained synthetic email; edited user metadata is insufficient. New businesses must be guarded synthetic owned drafts. Cleanup touches only IDs created by that invocation. No hosted reset command exists.


## Required native-device validation carried forward

Physical Android/iOS device restart, SecureStore/Keychain persistence, operating-system deep-link handoff and native screen-reader checks remain **UNVERIFIED**. The founder explicitly requested preserving these for the required device validation gate; SDK recreation, mocked native tests and Expo browser callbacks do not substitute for them. Complete this gate before any native pilot/release under the project security/release requirements. Generated-link development acceptance does not verify external SMTP delivery.
