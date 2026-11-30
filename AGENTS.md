# Appointo — permanent agent instructions

## Source of truth
Read README.md and docs/PRODUCT.md before any task. The product specification defines the intended user experience, roles, constraints, MVP and deferred enhancements. Treat it as a proposed founder baseline. Do not silently change product scope, stack or business model; record significant proposals and obtain founder approval for scope changes.

## Current phase
Step 1 is product definition only. Do not scaffold apps, install packages, create Supabase projects, apply migrations, deploy, publish to stores or implement features unless the founder explicitly starts the next step. The numbered 0.0–2.0 implementation roadmap will be authored in Step 2. A product specification is not evidence that a feature exists.

## Rules for subsequent implementation
- Read the current roadmap, task prompt and status once those files exist; execute exactly one authorized stage, respect dependencies, stop at its gate.
- Inspect existing code and git state first; preserve unrelated changes. Prefer simple maintainable solutions suitable for a solo developer.
- Keep shared TypeScript contracts and booking logic consistent across mobile, web and AI. No parallel mock production systems.
- Never fabricate data or success states. Production uses actual database-backed inventory. Synthetic fixtures clearly labeled and isolated.
- Enforce authorization and tenant isolation on server/database, not merely UI. No service-role keys, OpenAI secrets, tokens or real personal data in source, logs or clients.
- Booking mutations are transactional, idempotent and conflict-safe. AI only retrieves real slots and passes the user to explicit booking confirmation.
- Use EUR cents for prices, UTC instants and Europe/Nicosia local scheduling, Greek/English strings, accessible responsive UI.
- Verify current official docs and compatible versions before selecting dependencies; pin versions and commit lockfile.
- Add relevant tests, run typecheck/lint/tests for affected code, document commands and actual outcomes. If blocked, record why; do not mark complete or skip silently.
- Update the status and decision log when present. Report changed files, behavior, checks, known issues and next eligible stage. Do not start it automatically.
- Never push secrets or production customer data. No production mutation, paid services, release, destructive actions or changes to repository visibility without authorization.

The founder can authorize future stages explicitly. Routine implementation choices within an authorized stage are allowed without repeated questions.
