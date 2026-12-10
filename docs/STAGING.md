# Staging and distribution

Stage1.8 is **PARTIAL / BLOCKED**, authorized2026-12-10. Progress remains **18/21**. This branch prepares local configuration; it creates no project, deployment, build, account, subscription or production resource. No store publication or Stage1.9 authorization.

## Environment contract

The public registry is `packages/api-client/src/deployment.ts`. Development stays pinned to CPU Clinic / rantelio, `pdraombytacqqseueuvf`. Staging and production database refs, HTTPS origins, native identifiers and EAS project UUIDs are **null** until founder-approved identities are reviewed into that registry. They cannot fall back to development. Separate Supabase projects and separate EAS project identities are required; do not clone development records into staging.

| Application | Explicit selector | Provider scope | Database and origin |
|---|---|---|---|
| Local development | `NEXT_PUBLIC_APP_ENV=development`, `EXPO_PUBLIC_APP_ENV=development` | Local / EAS development | Existing pinned development project; localhost web origin |
| Staging web | `NEXT_PUBLIC_APP_ENV=staging` | Vercel Preview only | Approved isolated staging ref and stable HTTPS origin |
| Staging native | `EXPO_PUBLIC_APP_ENV=staging` | EAS preview/testflight, environment preview | Same staging backend; separate app ID/scheme/project UUID |
| Production | explicit production selector | Vercel Production / EAS production | Separate approved production backend and origin; not provisioned or authorized |

Public variables contain only environment, API URL, publishable key, site origin and EAS project UUID. Native IDs and UUIDs are public identity, not signing credentials. Prefer Supabase publishable keys; deployment preflight rejects legacy JWTs. Existing development runtime still supports a matching-ref anon JWT. Opaque publishable/secret key ownership cannot be proven offline: verify their project in the approved dashboard and authenticated remote smoke gate.

Before a physical-device development build, founder/operator must also review a device-reachable development web origin into the registry (approved LAN origin or protected HTTPS development origin). The localhost default remains for local web work and is explicitly rejected by native build preflight; a phone's localhost is the phone itself. Do not select a network host automatically.

Web server credentials are environment-scoped: `SUPABASE_DEV_SECRET_KEY`, `SUPABASE_STAGING_SECRET_KEY`, `SUPABASE_PRODUCTION_SECRET_KEY`. Never set more than the chosen environment's key. Each environment has its own random64-hex `RANTELIO_AUTH_COOKIE_SECRET`. Database URLs/passwords and provider tokens never belong in frontend build variables. Existing `scripts/db-cloud.ts` remains development-only and must never be repointed.

Vercel builds and EAS hooks run offline preflight. Unknown/unprovisioned environments, cross-provider selection, wrong API/origin, public secrets and provider activation fail closed. Local synthetic builds remain possible without credentials. A successful export is not a signed build. Database feature flags remain authoritative: AI disabled/budget0, email/push off, destructive retention off. No application env flag can substitute for the database checks.

## Prepared artifacts and commands

- `apps/web/vercel.json`: existing Next monorepo, Root Directory `apps/web`, root npm installation, automatic Git deployments disabled. Existing nonce CSP/no-store behavior preserved; remote connect-src follows the approved target. Hosted HTTPS adds HSTS without subdomain preload.
- `apps/mobile/eas.json`: standalone development/internal APK and iOS ad hoc profiles, staging preview, staging TestFlight/store profile, production AAB/store profile. No automatic submit/update, signing keys, account identity or invented project UUID. Development is deliberately a standalone build, not a dev-client build: no `expo-dev-client` dependency was added.
- `.easignore`/`.vercelignore` plus app-local copies: exclude local environment files, private tooling, signing files and database archives. Inspect the actual provider upload archive before a remote build; static patterns are not archive execution evidence. Review additional secret file names before upload.
- `supabase/staging/config.jsonc`: credential-free staging template, auto-seeding disabled. Materialize it as `supabase/config.jsonc` in a separate clean deployment checkout, alongside the exact migrations and functions; never replace the development config in place.
- `supabase/staging/seed.json`: fictional fixture recipe, supported Auth creation and existing RPC workflow; intentionally not an automatic remote mutation script.
- `node scripts/staging-plan.ts`: offline51-migration SHA256 inventory and explicit blockers. Save private execution output under ignored `.tools/`.
- `node scripts/verify-environment.ts web` / `mobile`: verify explicitly supplied variables without loading `.env.local` or contacting providers. Run with pinned Node24.22.3, from the repository root. Placeholder/unprovisioned profiles intentionally exit1.
- `node scripts/database-environment.ts`: offline database API/DSN identity check using explicit `RANTELIO_APP_ENV` and only matching `SUPABASE_DEV_*`, `SUPABASE_STAGING_*` or `SUPABASE_PRODUCTION_*` variables. Validates direct/session-pooler host, user, port, database and query overrides before any connection. This script makes no connection; an actual authorized executor must still enforce verified TLS and remote identity.
- [Deployment](runbooks/DEPLOYMENT.md), [distribution](runbooks/DISTRIBUTION.md), [backup/restore](runbooks/BACKUP_RESTORE.md), [rollback](runbooks/ROLLBACK.md), [monitoring](runbooks/MONITORING.md).

## Consolidated founder actions and costs

No action below has been performed. Prices checked2026-12-10 in USD; taxes/FX, account eligibility, existing quotas and regional prices can change. Obtain explicit action-specific approval and an agreed spending cap before any resource or paid operation.

| Required action | Expected cost / approval needed | Reason |
|---|---|---|
| Approve `com.rantelio.app.dev`, `com.rantelio.app.staging`, `com.rantelio.app` for both platforms, and schemes `rantelio-dev`, `rantelio-staging`, `rantelio` | No registration charge by this change; verify ownership/availability before registering | Stable co-installable identity and auth callbacks; proposals only, registry IDs remain null |
| Approve/create isolated EU Supabase staging and a separate temporary restore/rehearsal target; supply exact refs, scoped access and verified CA/session connection privately | Free only if eligible within2 active projects and limits; Pro from$25/month with additional projects from$10/month; actual restore/compute quote required | Synthetic staging smoke, migration/restore rehearsal; never repurpose development. [Supabase pricing](https://supabase.com/pricing) |
| Approve Vercel account/project, staging origin/domain, plan and preview deployment | Pro listed$20/month plus usage; confirm commercial eligibility and seat/usage charges. Domain extra if purchased | Actual Next preview, protected HTTPS/auth callback testing. [Vercel pricing](https://vercel.com/pricing) |
| Approve/link separate Expo/EAS identities; supply actual UUIDs and protected account access, then authorize named Android/iOS builds | Free allocation currently15 Android+15 iOS builds/month; Starter$19/month plus usage if chosen, no automatic upgrade | Installable signed binaries. [Expo pricing](https://expo.dev/pricing) |
| Supply an existing Apple Developer team/App Store Connect app or authorize enrollment; complete signing privately; approve selected tester group/device access | Apple membership$99/year or local currency if enrollment needed; hardware/account availability unknown | iOS ad hoc/TestFlight signing and actual iPhone acceptance. [Apple enrollment](https://developer.apple.com/programs/enroll/) |
| For Play internal track, supply existing Play app/access or authorize account registration and app setup | Google Play$25 one-time if new; not needed for direct internal APK installation | Play internal testing optional alternative to private APK distribution. [Play setup](https://support.google.com/googleplay/android-developer/answer/6112435) |
| Configure GitHub protected environments, branch gates, secret scopes and deployment owners; approve backup RPO/RTO, retention and incident ownership | Existing repository plan may support it; eligibility/upgrade quote unverified, no upgrade authorized | Human approval, exact-SHA release, recovery accountability |
| Provide Android/iPhone targets and authorize synthetic-account/device tests plus rehearsals | Existing equipment$0 incremental; hardware/services require a separate quote | Actual installation/auth/booking/recovery and restored integrity evidence |

No production resource is requested now. OpenAI spending remains **EUR0**; no OpenAI credential is required.

## Acceptance ledger

| Gate | Actual state |
|---|---|
| Prerequisite | PR18 merged as3a605fb, includes087588c; final-head CI48606637225/48606654886 and main CI48619634917 passed |
| Local isolation/configuration, builds and smoke | PASS locally: final382 shared/tool,42 native,96 browser coverage (43 web+36/17 mobile partitions after local-memory failure), Next build/three Expo exports, Doctor20/20, frozen Edge checks and187-artifact credential scan; see STATUS for exact limitations |
| Staging Supabase/auth/synthetic smoke | BLOCKED: no approved remote target/credentials |
| Vercel preview and live HTTPS redirects/headers | BLOCKED: no approved project/origin/deployment |
| Signed Android/iOS preview and actual device tests | BLOCKED: approved IDs/EAS UUIDs/signing/accounts/devices and build authorization absent |
| Migration and backup restoration rehearsal | BLOCKED: isolated targets, backup/restore authorization and credentials absent; planning/inventory is not rehearsal |
| Operational alert delivery and provider log review | BLOCKED until preview exists and operational owner/settings approved |

Remaining legal, provider delivery and AI activation gates from Stage1.7 continue independently. Do not mark Stage1.8 COMPLETE or progress19/21 while any mandatory gate is blocked.

Official guidance: [Vercel monorepos](https://vercel.com/docs/monorepos), [environments](https://vercel.com/docs/deployments/environments), [external pipelines](https://vercel.com/docs/git/external-pipelines), [Supabase environments](https://supabase.com/docs/guides/deployment/managing-environments), [Expo variants](https://docs.expo.dev/build-reference/variants/), [EAS profiles](https://docs.expo.dev/eas/json/). Local version-specific Next docs were consulted for headers and instrumentation.
