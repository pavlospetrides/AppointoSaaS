# Rantelio — Cyprus appointment marketplace & business SaaS

**Rantelio connects customer booking on Expo/public web with a responsive business calendar and daily operational management on its synthetic development project.** Both clients and the business dashboard use the same authoritative availability and atomic booking engine. See [business calendar](docs/BUSINESS_CALENDAR.md), [customer booking](docs/CUSTOMER_BOOKING.md) and [verification status](docs/STATUS.md).

Stage 1.7 is **COMPLETE**, progress **18/21**, on `feat/stage-1.7-qa-performance`. Canonical technical QA passed: clean installation, full verification, 95/95 browser tests, hosted acceptance, preservation and green branch CI. AI remains disabled with database budget zero; real email/push and destructive retention remain disabled. Offline AI quality **22/25 (88%)** is a separate unmet activation gate. Physical-device, staging, provider and legal/pilot gates remain open. Next incomplete stage: **1.8 - Staging & distribution setup**, **PARTIAL / BLOCKED**, authorized2026-12-10. Local environment/Vercel/EAS preparation and runbooks are implemented; actual staging smoke, web preview, signed native/device testing and migration/restore rehearsal await approved resources and credentials. Progress remains18/21; Stage1.9 is not eligible. See [STAGING](docs/STAGING.md) for evidence and consolidated founder actions/costs. See [QA](docs/QA.md), [PERFORMANCE](docs/PERFORMANCE.md), [AI](docs/AI.md) and [SECURITY_AUDIT](docs/SECURITY_AUDIT.md).

Rantelio lets customers discover participating appointment-based businesses, compare services, prices, reviews and real availability, then book appointments without calling. Businesses get a public profile, shareable booking page, services, staff and a unified calendar. AI understands Greek, Greeklish and English and searches the same live booking inventory. It cannot invent slots or book autonomously.

Initial pilot: Limassol barbers, hair salons and beauty/nail studios. Expand only after validation. Healthcare, payments and advanced integrations are gated.

## Start here (read in order)
- [AGENTS.md](AGENTS.md): permanent Codex rules.
- [Product specification](docs/PRODUCT.md): roles, screens and behavior.
- [Architecture](docs/ARCHITECTURE.md): stack, repository shape, deployment and contracts.
- [Database and booking](docs/DATABASE.md): schema, RLS, scheduling, atomic mutations.
- [AI assistant](docs/AI.md): strict read-only tool contract.
- [Security and release](docs/SECURITY.md): privacy, tests and gates.
- [Research and decisions](docs/RESEARCH.md): sources, assumptions and unresolved choices.
- [Roadmap](docs/ROADMAP.md): 21 ordered stages, 0.0–2.0.
- [Prompts](prompts/PROMPTS.md): ready-to-execute instructions and acceptance criteria.
- [Status](docs/STATUS.md): source of truth for stage progress and evidence.
- [Skill routing](docs/SKILLS.md): selective installation, stage-specific usage and token budget.

## Technology baseline
Expo / React Native / Expo Router / TypeScript (iOS + Android); Next.js App Router (business/admin web and public booking pages); Supabase Postgres/Auth/Storage/Edge Functions; OpenAI Responses API; npm workspaces; Zod and TanStack Query; Vercel web hosting; EAS native builds and submission; GitHub Actions. Pay at venue initially. No separate Python or custom server. Pin compatible versions during 0.0.

## Local setup (Rantelio GUI preview)

Use the repository folder containing this README and `package.json`. To use the synthetic preview without credentials, open `/explore?preview=synthetic` on web and `/?preview=synthetic` in Expo web. For live development setup and media configuration, see [Business profiles](docs/BUSINESS_PROFILES.md).

Install **Node 24.22.3 LTS** with its bundled **npm 11.19.1** from [Node.js](https://nodejs.org/dist/v24.22.3/), or use an existing Node version manager. `.node-version` and `.nvmrc` record the same pin. Reopen PowerShell after installation. The project checks exact engine versions; it does not change the global Node installation.

From Windows PowerShell:

```powershell
Set-Location 'C:\path\to\your-repository'
node --version # v24.22.3
npm --version  # 11.19.1
npm ci
npm run verify
```

If local PowerShell policy prevents `npm.ps1` from running, use `npm.cmd` in these commands. Do not weaken machine execution policy. Run installs at the root only: one `package-lock.json` covers all six workspaces. Use `npm ci` for reproduction, and intentional `npm install` changes only when updating dependencies.

In terminal one:

```powershell
npm run dev:web
```

Open `http://localhost:3000`. In terminal two, at the same repository root:

```powershell
npm run dev:mobile
```

Scan the Expo QR code with a compatible Expo Go app on Android/iPhone, with the phone and computer on the same trusted LAN. The app shows Rantelio with Home, Explore, Assistant, Appointments and Profile tabs. Expo Go must support the pinned SDK 58; if it does not, use a matching supported client/development build when separately authorized. This stage does not provision EAS or signing accounts. Windows cannot run the iOS Simulator; iOS native validation needs a Mac simulator or an actual iPhone.

To smoke the Expo route in a desktop browser without a native device:

```powershell
npm run dev:mobile:web
```

Open `http://localhost:8081`. Stop the first Expo process before starting this alternative because both use port 8081. Browser rendering and Android/iOS JS exports do **not** establish native device correctness.

For LAN access, use `ipconfig` to find the computer's active IPv4 address. Web is available at `http://YOUR_LAN_IP:3000`; Expo prints its device URL. Allow Node through Windows Firewall on a trusted private network if needed; guest Wi-Fi client isolation/VPNs may block access. A phone's `localhost` points to the phone. Later local backend stages must use a device-reachable LAN URL, never phone localhost. Location permission is unrelated to LAN access.

Use `npm run dev --workspace=@rantelio/mobile -- --clear` to clear Metro cache after dependency/config changes. If 3000/8081 is occupied, stop your earlier server or explicitly pass a different port to the workspace script; follow the actual CLI URL. No global Expo CLI is needed.

### Checks and repository layout

| Root command | Purpose |
|---|---|
| `npm run lint` | ESLint on both apps and all shared source |
| `npm run typecheck` | Strict TypeScript on all six workspaces |
| `npm test` | Vitest shared unit tests |
| `npm run test:mobile` | Native component and actual Expo route tests with Jest/Expo |
| `npm run test:e2e` | Playwright browser navigation/layout/theme/locale and axe accessibility checks |
| `npm run build:web` | Next.js production build |
| `npm run build:mobile` | Expo Android/iOS JS bundles and static web export |
| `npm run check:mobile` | Expo SDK dependency compatibility |
| `npm run doctor:mobile` | Pinned Expo doctor checks |
| `npm run verify` | All the above (no backend or deployment) |
| `npm run start:web` | Serve the completed Next production build |

`apps/mobile` contains the Expo Router app; `apps/web` the Next App Router app. Shared source workspaces are `@rantelio/contracts`, `domain`, `design-tokens`, `api-client`, `i18n` and `preview`. They need no separate build. Domain/API shells do not implement scheduling, transport or credentials. The preview adapter is isolated synthetic data and must never become a production inventory fallback. Future database checks belong to Stage 0.2; no passing DB stub exists.

### Preview routes and controls

- Web: `/` landing, `/explore`, `/favorites`, `/book/forma` (or motion/luma/paws), `/login`, `/register`, `/recovery`, `/privacy`, `/dashboard/demo`, `/dashboard/demo/calendar`, `/services`, `/staff`, `/customers`, `/profile`, `/analytics`, `/settings` beneath `/dashboard/demo`, and `/preview/admin` (synthetic administration). `/admin` is now server protected.
- Mobile: five tabs plus `/business/forma`, `/booking/forma/service`, `/staff`, `/time`, `/review` beneath that provider's booking path, `/appointment/demo-upcoming`, `/favorites`, `/settings`, `/login`, `/register`, `/recovery`, `/privacy`, `/support`.
- Language/theme controls are in the header and settings. Mobile Profile → Settings also exposes Content/Loading/Empty/Error states; web uses the Data state selector. Retry restores the synthetic content without losing selection.
- Favorites, drafts and preferences last for the current preview session; a full reload resets them. Synthetic appointment dates are fixed in December 2026 and are not live availability. Booking and operational management actions remain disabled; Stage 0.3 authentication has its own live development flow.
- Identity assets and rationale: [BRAND](docs/BRAND.md). Founder naming decision and photo credits: [RESEARCH](docs/RESEARCH.md). The legacy repository/folder name is intentionally unchanged; active code uses Rantelio.

Browser tests require a browser. Install Playwright Chromium once with `npx playwright install chromium`, then run `npm run test:e2e`. Alternatively, to use an installed Chrome on Windows:

```powershell
$env:PLAYWRIGHT_CHANNEL = 'chrome'
npm run test:e2e
```

The runner starts missing local servers and reuses existing ones outside CI. After changing Expo source while a server is in CI mode, restart it before testing: CI mode disables normal watching/reload. Failure traces/reports go to ignored `test-results`/`playwright-report`; viewport captures are in ignored `.artifacts/stage-0.1`. Browser preview and native Jest tests do not replace later physical-device and screen-reader verification.

Each application now has an `.env.example` for Stage 0.3 public configuration. Copy it to that app’s ignored `.env.local`; follow [AUTHENTICATION](docs/AUTHENTICATION.md). Never put private keys in `EXPO_PUBLIC_*`/`NEXT_PUBLIC_*`. Local `.tools`, build/cache directories and environment files are ignored. No application secrets are needed for CI.

GitHub Actions runs clean install, verification and browser tests against production Next and the Expo preview on Ubuntu. Windows local evidence and unrun device checks are recorded in [STATUS](docs/STATUS.md). CI execution is only confirmed when an actual Actions run is recorded; adding a workflow is not evidence it ran.

## Supabase Cloud development (Stage 0.2)

Development uses **CPU Clinic / rantelio**, ref `pdraombytacqqseueuvf`, with synthetic data. Next.js and Expo read published profiles from that project. The catalogue, owner setup and private Storage flows are described in [Business profiles](docs/BUSINESS_PROFILES.md). Sample booking and schedule screens remain in the synthetic preview.

See [CLOUD_DATABASE](docs/CLOUD_DATABASE.md) for schema/security, Windows setup, credential handling, migration history/preview/application, supported Auth seeding, generated types and rollback-only database tests. Root commands: `db:inspect`, `db:history`, `db:preview`, `db:replay` (empty baseline only), `db:apply`, `db:seed`, `db:types`, `db:types:check`, `test:db`, `db:advisors`, `db:verify`. No hosted reset command exists. Credentials remain in ignored configuration; privileged keys are never frontend variables. The intermittent Stage 0.1 CI issue is founder-deferred and all existing tests are retained.

## Authentication development (Stage 0.3)

See [AUTHENTICATION](docs/AUTHENTICATION.md) for secure sessions, callbacks, roles, invitations, environment setup and acceptance commands. Live development auth uses only the designated Cloud project. Email confirmation remains enabled; the development verification flow must be founder-approved. No SMTP delivery or complete stage gate is implied by implemented screens.

## Start Codex
Check [STATUS](docs/STATUS.md), open the repository root in VS Code and authorize exactly one eligible stage. The original foundation command is:
> Read AGENTS.md, docs/STATUS.md, docs/SKILLS.md and the relevant specifications. Execute only stage 0.0 from prompts/PROMPTS.md. Verify prerequisites and acceptance checks, update STATUS with evidence, report and stop. Do not start another stage.

Repeat with the next eligible stage only after review. Do not skip incomplete gates or automatically deploy. Review changes and commit/push yourself or explicitly authorize Codex.

## Milestones
- 0.0–0.9: foundation, GUI, database, auth and real operational booking.
- 1.0–1.5: discovery, reviews, AI, notifications, admin and insights.
- 1.6–2.0: privacy, QA, staging, controlled pilot and release readiness.

Stage 2.0 is a go/no-go gate, not store publication. Paid accounts, remote changes and production releases require founder authorization.

Public repository: never commit secrets, real customer data, credentials or production dumps. Consider changing visibility to private before proprietary implementation.
# Customer account features

Stage 1.1 connects Expo and Next favorites, completed-appointment reviews, public rating aggregates, business responses/moderation, account preferences and support/privacy requests to the existing hosted development backend. See [CUSTOMER_ACCOUNT](docs/CUSTOMER_ACCOUNT.md) for policy, security boundaries, migrations and actual verification evidence. Synthetic preview favorites remain explicitly separate and memory-only.
