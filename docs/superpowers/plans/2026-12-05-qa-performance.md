# Stage 1.7 QA and performance implementation plan

**Goal:** Verify the release candidate, correct demonstrated defects and improve AI intent quality without paid provider calls.

**Architecture:** Reuse the canonical hosted scheduler, guarded synthetic acceptance harnesses and existing application boundaries. Add a reusable deterministic interpretation layer to the existing model adapter. Measure before optimizing; preserve historical evidence.

**Spec:** `prompts/PROMPTS.md` Stage 1.7, `docs/ROADMAP.md`, `docs/SECURITY.md`, and the founder's Stage 1.7 authorization supplied 2026-12-05.

## Constraints

- Dedicated `feat/stage-1.7-qa-performance` branch from current main `1cac00a85fbbe7304e275c97d2d8127144973c3a`; PR17 merged with reviewed head `0f6b01e583620d929f80828b2d5fa2fcc23166c2`.
- Main CI47549792139 and prerequisite CI47534663904 / CI47534632911 verified successful.
- Node24.22.3/npm11.19.1, committed lockfile; preserve existing untracked skill files.
- Only development `pdraombytacqqseueuvf`; no reset, Docker, production deployment, paid calls or feature activation.
- Preserve existing accounts/sessions/data and all51 AI reservations. Cleanup invocation-owned fixtures only; preserve historical evaluations unchanged.
- Retain original89 browser tests and all baseline assertions/timeouts. Report unavailable native/device checks honestly.

## Tasks

- [x] Clean dependency installation; full baseline verify (308 shared/tool,42 native), build/exports/Doctor; retain logs in ignored `.tools/stage17-*`.
- [x] Hosted preservation snapshot and DB baseline:890 SQL assertions,51 migration history entries, generated types/advisors; frozen Deno checks and credential/dependency scans.
- [ ] Reuse hosted acceptance across customer, business, administration, privacy and notifications; expand independent-connection booking races for the requested missing scenarios.
- [ ] Add reproducible bounded synthetic performance harness in `scripts/qa-performance*.ts`, record initial measurements and safe plans in `docs/PERFORMANCE.md`; fix only demonstrated bottlenecks and repeat comparable measurements.
- [x] Add failing parser/state/privacy regressions, implement reusable deterministic multilingual constraints in `supabase/functions/_shared/`, integrate existing adapter and authenticated feature/quota boundary; run focused tests.
- [x] Replay recorded provider outputs without modifying originals; add new multilingual offline cases and frozen independent dataset; report historical/live, replay, parser and mock results separately in `docs/AI.md`.
- [ ] Run complete original browser suite; inspect representative production web/Expo journeys, resilience, Greek/English, themes, narrow-screen accessibility and performance; add focused regressions only for demonstrated gaps/defects.
- [x] Inspect native tooling and existing Maestro definitions, improve core definitions if useful; document exact unexecuted device requirements.
- [x] Review compatible dependency remedies and security boundaries; no forced/incompatible advisory fixes.
- [ ] Clean final npm ci and complete acceptance suite after implementation; hosted preservation/flags/scheduler verification; independent focused final code review, correct blockers.
- [ ] Update QA/PERFORMANCE/AI/SECURITY_AUDIT/STATUS/ROADMAP with actual evidence. Mark complete18/21 only if canonical technical acceptance passes; physical/live/pilot gates stay explicit.
- [ ] Commit, push, create dedicated PR; verify CI and remote documentation. Do not merge or start1.8.

## Review focus

- Money/time ambiguity or conflicting date phrases must clarify without silently changing constraints.
- Provider patches must preserve unrelated prior filters and cannot clear constraints without explicit removal.
- Deterministic paths retain session, privacy, quota and feature gates; zero budget is not bypassed.
- Booking races use independent connections and prove persistent outcomes, recovery and rollback.
- Benchmark fixtures, plans and cleanup cannot change preserved data; development timings do not establish production capacity.

## Execution record

- Prerequisites verified; founder has already authorized implementation, tests, commits, pushes and PR creation. No additional generic plan approval is needed.
- In-place dedicated branch follows founder's requested checkout/branch workflow; no additional worktree created.
- Baseline completes before implementation agents modify source. Hosted work and offline AI work have disjoint file ownership; root owns builds/browser/final integration and release documentation.
