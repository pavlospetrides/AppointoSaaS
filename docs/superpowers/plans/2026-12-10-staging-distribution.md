# Stage 1.8 implementation plan

**Goal:** Prepare isolated deployment and native distribution locally within the founder's authorization.
**Spec:** prompts/PROMPTS.md Stage 1.8 and founder instructions, 2026-12-10.
**Architecture:** Keep existing development tooling pinned. One public target registry defines approved environments; unprovisioned staging/production fail closed. No infrastructure creation or deployment in this branch.
**Stack:** Existing Next.js/Expo/npm workspaces, Supabase Cloud, Vercel, EAS and GitHub Actions. No new runtime dependency.

Constraints: preserve data and 51 AI reservations; AI off/budget zero, real email/push off, destructive retention off; OpenAI spending EUR0. No automatic release, store submission, production deployment or Stage1.9. Progress remains18/21 until remote acceptance passes.

Review focus: missing/unknown environment, dev credentials in previews, cross-project legacy JWTs, secret archive inclusion, historical scheduler's development URL.

- [x] Add failing environment-isolation tests in `scripts/deployment.test.ts`; implement `packages/api-client/src/deployment.ts` and checked-in target registry; integrate public auth, CSP, scoped server keys and native callback scheme. Run focused tests.
- [x] Add tested deployment preflight and migration inventory in `scripts/verify-environment.ts` and `scripts/staging-plan.ts`. Prepare `apps/web/vercel.json`, EAS profiles/config/hooks and archive exclusions. Unassigned project references and identifiers remain null; proposed identifiers live in documentation only.
- [x] Add privacy-safe operational events, Next error hook and health endpoint with focused tests. No external collector or tracking SDK.
- [x] Create STAGING and deployment/distribution/backup/rollback/monitoring runbooks, synthetic staging seed recipe and protected-environment template. Explain remote approval, costs, rehearsals, safeguards and acceptance evidence.
- [x] Run focused tests, full verify, browser smoke/full suite as warranted, credential exposure scan and diff checks. Reuse unchanged890 SQL assertions/51 migrations evidence; do not mutate a database. Review changes, fix findings, update STATUS/ROADMAP, commit/push/open PR. Stop without merge.

Prerequisite evidence: PR18 merged, reviewed087588c ancestor of main3a605fb; final-head CI48606637225/48606654886 and main CI48619634917 succeeded. Existing untracked `.agents/` and `skills-lock.json` excluded.

Local verification: final382 shared/tool,42 native,43 web plus36/17 mobile browser partitions, production web/three Expo exports, Doctor20/20, frozen Edge checks,187 public artifact scan. Initial combined browser run failed local memory and was stopped; assertions/timeouts/retries unchanged.53 preservation hashes/51 AI reservations match. Mandatory remote acceptance remains blocked18/21; delivery is the dedicated unmerged PR.

Founder revision2026-12-11: continue this completed local plan on the same branch/PR19; shared development/controlled-preview backend pdraombytacqqseueuvf is now explicit, production isolated, separate staging/restore infrastructure deferred pre-production. No stage restart or unrelated full test rerun. Focused81/81 tests plus lint/tools/API-client types/frozen Edge checks pass; remaining actual hosting/distribution gates are in STAGING.md.
