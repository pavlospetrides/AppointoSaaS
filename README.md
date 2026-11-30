# Appointo — Cyprus appointment marketplace & business SaaS

**Working name. Documentation-only starter.** The product is not yet implemented.

Appointo lets customers discover participating appointment-based businesses, compare services, prices, reviews and live availability, and book appointments without calling. Businesses get a public profile, shareable booking page, staff management and calendar. An AI assistant searches the actual marketplace using natural Greek or English requests (e.g. haircut in Limassol on 15 April up to €15). No fabricated slots or autonomous bookings.

Start with barbers, hair salons and beauty/nail studios in Limassol. Expand after validating supply and customer demand. Healthcare, payments and advanced integrations are gated, not MVP promises.

## Start here
- [AGENTS.md](AGENTS.md): permanent Codex rules.
- [Product specification](docs/PRODUCT.md): roles, screens and behavior.
- [Architecture](docs/ARCHITECTURE.md): stack, environments, deployment and API boundaries.
- [Database and booking](docs/DATABASE.md): model, RLS, scheduling and atomic transactions.
- [AI assistant](docs/AI.md): tool contract, search and safety.
- [Security and launch](docs/SECURITY.md): privacy, testing and release gates.
- [Roadmap](docs/ROADMAP.md): stages 0.0–2.0.
- [Prompts](prompts/PROMPTS.md): 21 implementation prompts.
- [Status](docs/STATUS.md): the source of truth for progress.
- [Decisions and research](docs/RESEARCH.md): assumptions and reference links.

## Start Codex
Clone the repository and open its root in VS Code. In a new Codex session, paste:
> Read AGENTS.md, README.md, docs/STATUS.md and the relevant specifications. Execute only stage 0.0 in prompts/PROMPTS.md. Verify its acceptance criteria, update STATUS.md, report evidence and stop.

Repeat with the next ready stage, not the next arbitrary number. Review changes and commit before moving on.

## Proposed stack
Expo / React Native / Expo Router / TypeScript (iOS + Android); Next.js App Router (business/admin web and public booking links); Supabase Postgres/Auth/Storage/Edge Functions; OpenAI Responses API; npm workspaces; Zod and TanStack Query; Vercel web hosting; EAS cloud mobile builds; GitHub Actions. Pay at venue initially. No separate Python or custom server. Pin compatible versions during 0.0.

## Scope milestones
0.0–0.9 foundation and operational booking; 1.0–1.9 marketplace, AI, notifications and controlled pilot; 2.0 founder-approved launch readiness. Do not promise production deployment before release gates pass.

This repository is public at initialization. Never commit secrets, real customer information, production dumps or credentials. Consider changing visibility to private before proprietary implementation.
