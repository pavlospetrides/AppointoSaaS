# Rantelio — permanent agent instructions

Rantelio is the founder-selected product name. Use Rantelio and `@rantelio/*` in active branding and code. Preserve historical records and the existing repository identity unless the founder separately authorizes a repository rename.

## Founder database architecture decision (Stage 0.2)

Development uses Supabase Cloud only: the founder-designated **CPU Clinic / rantelio** project, ref `pdraombytacqqseueuvf` (logical purpose: Rantelio development). This supersedes former local database/Docker requirements. No Docker, WSL, local Postgres, self-hosted Supabase, `supabase start` or separate backend server. Pin and validate the explicit development endpoint before any query/mutation; inspect existing state and never reset a hosted database. Never select another project automatically. Production infrastructure, paid resources and application deployment remain separately gated. Stage 0.2 authorizes reviewed migrations, supported Auth synthetic seeding, tests and advisors on this development project only. Credentials remain ignored and server-only. Preserve historical evidence; current setup is in docs/CLOUD_DATABASE.md. The intermittent Stage 0.1 CI issue is founder-deferred; retain tests and avoid unrelated GUI changes.

**Stage 1.8 founder revision (2026-12-11):** the same CPU Clinic / rantelio project `pdraombytacqqseueuvf` now explicitly serves development and controlled previews. No additional Supabase project now. Preserve all existing data/sessions and51 AI reservations; no reset/replay/restore or shared Auth/worker reconfiguration as preview setup. Production remains isolated and separately gated. Separate staging infrastructure and isolated backup restoration rehearsal are deferred outstanding pre-production gates, never claimed passed. See docs/STAGING.md.

**Stage 1.8 no-purchase priority:** retain Vercel Hobby unchanged and defer hosting until commercially eligible hosting is approved. No paid team, upgrade, charge or Apple membership purchase. Continue local/native preparation, prioritizing direct Android internal APK testing without Google Play; prepare unsigned iOS Simulator/personal testing paths. Actual signing/install/device tests and deferred hosting/recovery gates must remain unclaimed until executed.

## Source of truth
Read docs/STATUS.md, the authorized stage in prompts/PROMPTS.md, and docs/SKILLS.md routing first. In a fresh session establish the README and architecture baseline; consult the relevant product, database, AI, security and research sections needed for the stage. Do not repeatedly load unchanged full files. The product specification defines the intended user experience, roles, constraints, MVP and deferred enhancements. Treat it as a proposed founder baseline. Do not silently change product scope, stack or business model; record significant proposals and obtain founder approval for scope changes.

## Current phase
Product definition and technical planning are complete. Read docs/STATUS.md for the current phase and next eligible stage. Do not implement until the founder explicitly authorizes a numbered stage. Follow prompts/PROMPTS.md exactly; docs/STATUS.md is the progress ledger. A product specification is not evidence that a feature exists. Never start the next stage automatically or bypass an incomplete prerequisite. Do not auto-push; founder reviews and commits/pushes or explicitly authorizes it.

## Skill and context budget
Follow docs/SKILLS.md. Default to no skill for routine work; select the smallest relevant skill set for the current subtask, normally one, two only if justified. Read only necessary references. Do not install all skills or duplicate plugins. Record the skills actually used and why in the final report; never sacrifice security or tests for token savings.

## Rules for subsequent implementation
- Read the current roadmap, task prompt and status; execute exactly one authorized stage, respect dependencies, stop at its gate.
- Inspect existing code and git state first; preserve unrelated changes. Prefer simple maintainable solutions suitable for a solo developer.
- Keep shared TypeScript contracts and booking logic consistent across mobile, web and AI. No parallel mock production systems.
- Never fabricate data or success states. Production uses actual database-backed inventory. Synthetic fixtures clearly labeled and isolated.
- Enforce authorization and tenant isolation on server/database, not merely UI. No service-role keys, OpenAI secrets, tokens or real personal data in source, logs or clients.
- Booking mutations are transactional, idempotent and conflict-safe. AI only retrieves real slots and passes the user to explicit booking confirmation.
- Use EUR cents for prices, UTC instants and Europe/Nicosia local scheduling, Greek/English strings, accessible responsive UI.
- Verify current official docs and compatible versions before selecting dependencies; pin versions and commit lockfile.
- Add relevant tests, run typecheck/lint/tests for affected code, document commands and actual outcomes. If blocked, record why; do not mark complete or skip silently.
- After every stage status change, update docs/STATUS.md with evidence AND synchronize docs/ROADMAP.md: change [ ] to [x] only for verified COMPLETE stages, update the progress count and next incomplete stage. Keep partial or blocked stages unchecked. Include both files with the implementation commit; push after founder authorization and confirm the remote checklist reflects the update. Update docs/RESEARCH.md decision record as appropriate. Report changed files, behavior, checks, known issues and next eligible stage. Do not start it automatically.
- Never push secrets or production customer data. No production mutation, paid services, release, destructive actions or changes to repository visibility without authorization.

The founder can authorize future stages explicitly. Routine implementation choices within an authorized stage are allowed without repeated questions.
