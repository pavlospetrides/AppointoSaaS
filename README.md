# Appointo — Cyprus appointment marketplace & business SaaS

**Working name. Stage 0.0 local foundation; see STATUS for verification evidence. Product functionality is not implemented.**

Appointo lets customers discover participating appointment-based businesses, compare services, prices, reviews and real availability, then book appointments without calling. Businesses get a public profile, shareable booking page, services, staff and a unified calendar. AI understands Greek, Greeklish and English and searches the same live booking inventory. It cannot invent slots or book autonomously.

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

## Local setup (Stage 0.0)

Use the repository folder containing this README and `package.json` (not its parent). No Supabase account, Docker, API key, `.env` file or paid account is needed for these minimal apps. They display a local foundation message only.

Install **Node 24.22.3 LTS** with its bundled **npm 11.19.1** from [Node.js](https://nodejs.org/dist/v24.22.3/), or use an existing Node version manager. `.node-version` and `.nvmrc` record the same pin. Reopen PowerShell after installation. The project checks exact engine versions; it does not change the global Node installation.

From Windows PowerShell:

```powershell
Set-Location 'C:\path\to\AppointoSaaS'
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

Scan the Expo QR code with a compatible Expo Go app on Android/iPhone, with the phone and computer on the same trusted LAN. Both should show “Appointo foundation”. Expo Go must support the pinned SDK 58; if it does not, use a matching supported client/development build when separately authorized. This stage does not provision EAS or signing accounts. Windows cannot run the iOS Simulator; iOS native validation needs a Mac simulator or an actual iPhone.

To smoke the Expo route in a desktop browser without a native device:

```powershell
npm run dev:mobile:web
```

Open `http://localhost:8081`. Stop the first Expo process before starting this alternative because both use port 8081. Browser rendering and Android/iOS JS exports do **not** establish native device correctness.

For LAN access, use `ipconfig` to find the computer's active IPv4 address. Web is available at `http://YOUR_LAN_IP:3000`; Expo prints its device URL. Allow Node through Windows Firewall on a trusted private network if needed; guest Wi-Fi client isolation/VPNs may block access. A phone's `localhost` points to the phone. Later local backend stages must use a device-reachable LAN URL, never phone localhost. Location permission is unrelated to LAN access.

Use `npm run dev --workspace=@appointo/mobile -- --clear` to clear Metro cache after dependency/config changes. If 3000/8081 is occupied, stop your earlier server or explicitly pass a different port to the workspace script; follow the actual CLI URL. No global Expo CLI is needed.

### Checks and repository layout

| Root command | Purpose |
|---|---|
| `npm run lint` | ESLint on both apps and all shared source |
| `npm run typecheck` | Strict TypeScript on all six workspaces |
| `npm test` | Vitest shared unit tests |
| `npm run build:web` | Next.js production build |
| `npm run build:mobile` | Expo Android/iOS JS bundles and static web export |
| `npm run check:mobile` | Expo SDK dependency compatibility |
| `npm run doctor:mobile` | Pinned Expo doctor checks |
| `npm run verify` | All the above (no backend or deployment) |
| `npm run start:web` | Serve the completed Next production build |

`apps/mobile` contains the Expo Router app; `apps/web` the Next App Router app. `packages/contracts`, `domain`, `design-tokens` and `api-client` export TypeScript source directly for workspace bundlers. They need no separate build. The shells do not implement a booking engine, transport or credentials. Tailwind is configured for later web work; the full design system is Stage 0.1. Future database checks are added at Stage 0.2, not represented by a passing stub now.

`.env.example` documents future **public** placeholders only. Copy relevant entries to the app's `.env.local` only at the authorized integration stage. Never put private keys in `EXPO_PUBLIC_*`/`NEXT_PUBLIC_*`. Local `.tools`, build/cache directories and environment files are ignored. No application secrets are needed for CI.

GitHub Actions runs clean install, verification and HTTP smoke on Ubuntu. Windows local evidence and unrun device checks are recorded in [STATUS](docs/STATUS.md). CI execution is only confirmed when an actual Actions run is recorded; adding a workflow is not evidence it ran.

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
