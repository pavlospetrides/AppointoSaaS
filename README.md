# Appointo — Cyprus appointment marketplace & business SaaS

**Working name. Product specification (Step 1). No application code yet.**

Appointo lets customers discover participating appointment-based businesses, compare services, prices, reviews and live availability, and book appointments without calling. Businesses get a public profile, shareable booking page, staff management and calendar. An AI assistant searches the actual marketplace using natural Greek, Greeklish or English requests (e.g. haircut in Limassol on 15 April up to €15). No fabricated slots or autonomous bookings.

Start with barbers, hair salons and beauty/nail studios in Limassol. Expand after validating supply and customer demand. Healthcare, payments and advanced integrations are gated, not MVP promises.

## Read first
- **[Complete product specification](docs/PRODUCT.md)** — product vision, customer mobile app, marketplace, AI assistant, business portal, admin, booking rules, roles, prioritization and acceptance scenarios.
- **[AGENTS.md](AGENTS.md)** — persistent instructions for Codex, security and workflow.

The product spec is the authoritative proposed baseline. Any scope changes should be recorded and agreed with the founder.

## Product surfaces
| Surface | Purpose |
| --- | --- |
| Customer mobile app | Discover, filter, ask AI, book and manage appointments |
| Business web portal | Public profile, services, staff, availability, unified calendar and reports |
| Public booking pages | Shareable links to the same live booking inventory |
| Platform admin | Onboarding, moderation, support and audit |

## Proposed technology direction
Expo / React Native / Expo Router / TypeScript (iOS + Android); Next.js App Router (business/admin web and public booking links); Supabase Postgres/Auth/Storage/Edge Functions; OpenAI API tool calling; npm workspaces; Vercel web hosting; EAS cloud mobile builds; GitHub Actions. Pay at venue initially. No separate Python or custom server. Pin compatible versions during implementation planning.

## Development status
- Step 1: Product definition — documented in docs/PRODUCT.md.
- Step 2: Technical architecture, database specification, AI API contract, security/release plan and detailed roadmap with 21 executable prompts (0.0–2.0) — not yet authored.
- Implementation: not started.

Do not start development merely because the product specification exists.

## Codex handoff for Step 1
> Read AGENTS.md, README.md and docs/PRODUCT.md in full. Understand the entire Appointo product: customer app, marketplace, AI assistant, business portal, admin, roles, booking lifecycle, constraints and MVP boundaries. Summarize your understanding and identify contradictions or open decisions. Do not write application code or begin implementation until instructed.

This repository is public. Never commit secrets, real customer information, production dumps or credentials. Consider changing visibility to private before proprietary implementation.
