# Appointo — Cyprus appointment marketplace & business SaaS

**Working name. Product and technical planning complete. Implementation not started.**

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

## Start Codex
Clone or pull the repository, open its root in VS Code, and send:
> Read AGENTS.md, docs/STATUS.md, docs/SKILLS.md and the relevant specifications. Execute only stage 0.0 from prompts/PROMPTS.md. Verify prerequisites and acceptance checks, update STATUS with evidence, report and stop. Do not start another stage.

Repeat with the next eligible stage only after review. Do not skip incomplete gates or automatically deploy. Review changes and commit/push yourself or explicitly authorize Codex.

## Milestones
- 0.0–0.9: foundation, GUI, database, auth and real operational booking.
- 1.0–1.5: discovery, reviews, AI, notifications, admin and insights.
- 1.6–2.0: privacy, QA, staging, controlled pilot and release readiness.

Stage 2.0 is a go/no-go gate, not store publication. Paid accounts, remote changes and production releases require founder authorization.

Public repository: never commit secrets, real customer data, credentials or production dumps. Consider changing visibility to private before proprietary implementation.
