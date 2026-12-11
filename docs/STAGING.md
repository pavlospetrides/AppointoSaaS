# Controlled preview and distribution

Stage1.8 continues on `feat/stage-1.8-staging-distribution` and draft PR19. **PARTIAL / BLOCKED,18/21**: remote web preview, signed native installation/device smoke and hosted operational checks have not been performed. The founder's2026-12-11 decision supersedes the original separate-staging requirement for this stage. No additional Supabase project is to be created now.

## Authorized Vercel execution - 2026-12-11

The founder authorizes dedicated Rantelio project setup, protected HTTPS **Preview** deployment of this branch, preview-only variables, exact additive Auth callbacks and invocation-owned synthetic web smoke. Deployment/fixture authorization carries forward; paid charges, subscription/plan changes and production remain unauthorized. Native builds/distribution still require their separate identities/signing/access and approval.

**Authentication resolved:** official CLI reports version69.0.0, authenticated as pavlospetrides. Read-only whoami, complete teams/project listings and team details show one accessible team: luxefinds (Pavlos' projects), owner role, billing plan hobby/status active, no trial. It has six existing projects; none is a dedicated Rantelio project. No eligible Pro/Enterprise team is currently accessible. Existing projects were only listed, never modified. The connected Vercel plugin remains installed/enabled but its project/deployment tools are not exposed here, so official CLI is the fallback.

**Current gate is commercial plan eligibility and cost approval, not authentication.** Vercel Terms section4 restricts Hobby to personal or non-commercial use. This Rantelio SaaS preview cannot be verified eligible under that plan. No paid upgrade/trial/subscription was initiated and no Hobby deployment was attempted. Current official Pro pricing is USD20/month platform fee with one deploying seat and USD20 usage credit, before taxes; usage overages and paid add-ons are additional and are NOT authorized. Do not silently upgrade luxefinds or affect its six existing projects. Either provide an existing commercially eligible deployment scope without new charges, or obtain approval for a specified Pro subscription/scope and spending controls before proceeding.

Prepared project/deployment proposal, unchanged until a suitable scope is selected:

| Setting | Prepared value / safeguard |
|---|---|
| Dedicated project | Rantelio, linked to pavlospetrides/AppointoSaaS; do not repurpose unrelated projects |
| Framework/root | Next.js, apps/web, workspace source outside root included, existing apps/web/vercel.json |
| Source/target | Reviewed feat/stage-1.8-staging-distribution commit; Preview only; Git automatic deployments off |
| Protection | Vercel Authentication, not the paid Password Protection add-on; exact protected HTTPS origin assigned only after project creation |
| Backend | Existing pdraombytacqqseueuvf, explicit staging/shared-development-preview mode; no new Supabase project |
| Variables/Auth | Preview-only public URL/key/mode/origin plus scoped server key and distinct cookie secret; exact additive Auth callbacks, no existing Site URL/allowlist/session replacement |
| Synthetic smoke | Invocation-owned auth/tenant/marketplace/booking/dashboard fixtures only; preserve existing data/51 reservations and all safety flags |

Actual preview URL: **not available**. Project creation/link/settings/variables: **not performed**. Deployment: **not started**. Auth callback additions: **not performed**. Authentication, marketplace, booking, owner dashboard, HTTPS security headers and health smoke: **NOT RUN against a remote preview**. Prior local/hosted development acceptance is not evidence of this unperformed preview.

Existing local authorized configuration contains the pinned Supabase public/server keys and database URL, but no Management API token; Management access for additive Auth settings still must be confirmed through a supported authenticated surface once hosting scope/origin is available. Secrets were checked for availability only, never printed. A database/server key is not a Management API credential. No remote resource, credentials, data, sessions, workers or safety flags were changed during these read-only account checks.

References checked2026-12-11: [Terms section4/Hobby restriction](https://vercel.com/legal/terms), [Pro pricing/usage](https://vercel.com/docs/plans/pro-plan), [Vercel Authentication](https://vercel.com/docs/deployment-protection/methods-to-protect-deployments/vercel-authentication), [official CLI whoami](https://vercel.com/docs/cli/whoami). Current Hobby/fair-use/pricing overview pages omit the former commercial-use wording; the restriction is verified against the current Terms, not inferred from old search snippets.

## Approved backend arrangement

CPU Clinic / rantelio, ref `pdraombytacqqseueuvf`, is the **shared development and controlled preview backend**. Logical environment `staging` means controlled preview; it does not mean an isolated database. Existing users, sessions, businesses, bookings, Storage objects and all51 AI reservations must survive unchanged. Shared data, quotas, Auth configuration, Storage and worker effects are common to both clients; a preview label is not data isolation. Restrict preview access to the authorized founder/testers and invocation-owned synthetic fixtures, with existing RLS/tenant authorization. Do not copy, reset, replay, restore over or bulk-clean the shared project.

The reviewed registry `packages/api-client/src/deployment.ts` explicitly assigns **both** development and staging to the exact approved ref with `backendMode: shared-development-preview`. Only that exact pair/ref may collide. This is a declared target, never a fallback. Production stays unprovisioned with mode `isolated` and is forbidden from using the shared project. App IDs, EAS UUIDs and origins remain distinct and subject to approval; the controlled preview HTTPS origin is still null until selected.

| Application | Explicit selector / mode | Provider scope | Backend |
|---|---|---|---|
| Local development | APP_ENV=development / shared-development-preview | Local, EAS development | pdraombytacqqseueuvf |
| Controlled web preview | NEXT_PUBLIC_APP_ENV=staging / NEXT_PUBLIC_BACKEND_MODE=shared-development-preview | Vercel Preview only | pdraombytacqqseueuvf |
| Controlled native preview | EXPO_PUBLIC_APP_ENV=staging / EXPO_PUBLIC_BACKEND_MODE=shared-development-preview | EAS preview/testflight, environment preview | pdraombytacqqseueuvf |
| Future production | APP_ENV=production / isolated | Production only, not authorized | Separate approved backend required; currently null |

Use the existing shared project's public publishable key. Preview server configuration uses `SUPABASE_STAGING_SECRET_KEY` as an explicit deployment-scoped alias for the existing shared backend's server key, not a new project/key or fallback to `SUPABASE_DEV_SECRET_KEY`. Only the selected deployment scope may be present. Keep preview's random64-hex cookie secret distinct. Never supply privileged keys to Expo or public variables. Opaque keys still require private dashboard ownership confirmation; offline checks cannot prove their project. The existing development database runner remains unchanged and pinned.

Native builds need an approved reachable web origin (not phone localhost), final app ID and actual EAS UUID. Local localhost development remains available. No identity, origin, project UUID or signing credential is invented. EAS env scopes and native identities remain separate even though the Supabase backend is shared.

## Prepared configuration

- Vercel: `apps/web`, include workspace files outside Root Directory, root npm install, explicit offline preflight before Next build. Automatic Git deployment is disabled; Preview scope must select staging/shared mode. Vercel Production cannot select the shared backend. Existing nonce CSP/no-store headers and hosted HSTS are retained.
- EAS: development/preview explicitly use shared mode; TestFlight inherits preview; production uses isolated mode and remains blocked. Dotenv, OTA updates, automatic submission and push registration remain off. Development is standalone, without an added dev-client dependency.
- `docs/deployment/staging-web.env.example` and `staging-mobile.env.example` pin the actual shared API URL. Existing upload exclusions remain in force; actual archive inspection is still required before an authorized upload.
- `node scripts/verify-environment.ts web|mobile` checks explicit app environment/mode, target, origin, scoped credentials, provider scope and disabled activation flags. `node scripts/database-environment.ts` requires explicit RANTELIO_APP_ENV/RANTELIO_BACKEND_MODE and matching scoped API/DSN. Both are offline, with no dotenv fallback or connection.
- `node scripts/staging-plan.ts` inventories51 existing migration hashes, records the shared-data hazard and deferred pre-production gates. It does not seed, replay migrations or deploy anything.
- `supabase/staging/seed.json` is an unexecuted synthetic recipe requiring separate fixture-mutation approval. `supabase/staging/config.jsonc` is an inactive template for deferred isolated infrastructure; do not materialize/apply it to the shared project.
- [Deployment](runbooks/DEPLOYMENT.md), [distribution](runbooks/DISTRIBUTION.md), [backup/restore](runbooks/BACKUP_RESTORE.md), [rollback](runbooks/ROLLBACK.md), [monitoring](runbooks/MONITORING.md).

Keep AI disabled, database AI budget0, real email/push off, destructive retention off and the existing in-app scheduler intact. No OpenAI calls/spending, new Supabase resources, purchases, remote deployment or paid build is authorized by this configuration decision.

## Remaining essential founder actions

Only the actions needed for web hosting and native distribution are requested now. Reuse existing accounts and credentials privately; do not provide secrets in chat or commit them. No purchase/plan change/build/deploy is authorized automatically. Previously checked provider prices are historical guidance from2026-12-10; confirm actual eligibility, quota and total cost at approval.

| Action | Purpose and cost boundary |
|---|---|
| Provide an existing eligible Vercel deployment scope with no new charges, or approve a specific Pro subscription/scope and cost controls; the only accessible team is Hobby. Preview deployment itself is already authorized | Web hosting; existing eligible plan may need no incremental purchase, otherwise obtain current quote before proceeding. No production deployment. Record the approved origin in the registry and configure only Preview variables. |
| Approve additive exact web/native Auth callback allowlist entries on the existing Supabase project, and privately provision preview variables using existing shared backend keys plus a distinct preview cookie secret | Preserve current Site URL, redirect entries, sessions and keys. No new Supabase project or key rotation is required. No cost expected for configuration alone. |
| Confirm preview app identifiers (`com.rantelio.app.staging` proposed for Android/iOS), Expo owner/actual project UUID, version/build numbers and selected Android/iPhone testers/devices | Keep dev/preview native identities distinct. Reuse an existing appropriate EAS identity where available; linking/creation requires approval. Native dev ID/origin is needed only if a dev binary is requested. Final production ID is deferred. |
| Provide existing signing access and approve the named native builds/distribution path and spend cap | Android internal APK needs no Play membership. iOS requires the owner's Apple team and ad hoc devices or App Store Connect/TestFlight access. Reuse credentials; no passwords/MFA/private keys in logs. Paid enrollment or EAS usage requires a separate current quote and approval. Play internal-track setup is optional, not a prerequisite for direct APK testing. |
| Approve the exact Preview/tester installation and synthetic smoke scope after inspecting upload exclusions and protected release controls | Record actual deployment/build IDs, source SHA and device results. Existing data remains protected; do not seed or clean fixtures without explicit mutation scope. |

## Acceptance and deferred gates

Local evidence is in STATUS: prior builds/exports,42 native tests,382 shared/tool tests and96 browser coverage remain valid for unchanged behavior; focused81/81 checks, lint, tools/API-client TypeScript, frozen Edge checks and offline migration inventory passed for this revision. Prior push CI48625933735 passed for6c6982a. This is not new hosted execution evidence.

| Gate | Actual state |
|---|---|
| Explicit shared backend and production separation | Locally configured/tested; no remote settings changed |
| Vercel HTTPS preview, callbacks/headers and controlled synthetic smoke | Not performed; selected hosting/origin/variables and deployment/smoke approval still needed |
| Signed Android/iOS preview, installation and physical-device tests | Not performed; IDs/EAS UUID/signing/accounts/devices and build authorization still needed |
| Hosted log controls/monitoring | Not performed; verify with the actual preview |
| Separate Supabase staging and isolated migration/backup restore rehearsal | **Founder-deferred, outstanding pre-production gates**, not passed and not requested now |

Progress remains18/21; Stage1.8 remains partial while active preview/distribution acceptance is unperformed. Do not infer completion of deferred isolation/recovery gates or start Stage1.9. No production publication.

Guidance already consulted: [Vercel monorepos](https://vercel.com/docs/monorepos), [external pipelines](https://vercel.com/docs/git/external-pipelines), [Supabase environments](https://supabase.com/docs/guides/deployment/managing-environments), [EAS profiles](https://docs.expo.dev/eas/json/). The shared-backend exception is the founder's infrastructure decision, not a claim of provider isolation.
