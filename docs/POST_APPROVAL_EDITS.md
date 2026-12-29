# Post-approval business edits — prepared, not installed

Founder request: preserve initial business approval/verification, removing only subsequent edit/photo review. No SQL was applied, including rollback-only DDL. No push, merge or deployment. PR24 stays draft; progress remains18/21. Existing photo remediation, Calendar/Receipt Printer work and pending P0 investigations remain intact.

## Inspected implementation

Read-only inspection pinned `pdraombytacqqseueuvf`. Initial publication is controlled by the existing publication request/admin decision workflow. `verification_state` is a separate badge: currently published businesses can be `unverified`. The change therefore uses recorded initial approval in `private.publication_decisions`, without inventing verification or changing badges.

Two additional gates cause the behavior being removed: `save_business_profile` stages published profile edits in `business_profile_changes`; media commit functions create unapproved replacement attachments. Services, professionals, hours and booking settings already persist directly. Their operational guard accepts active businesses and blocks suspension. Inspected mutation functions/triggers do not unpublish ordinary edits.

## Prepared change

[post-approval-business-edits.sql](../supabase/proposals/post-approval-business-edits.sql) replaces only four inspected functions:

- `save_business_profile`: previously approved businesses apply validated changes directly and clear the saved revision. Publication status, verification state, initial approval and explicit withdrawal remain unchanged.
- `commit_business_media` / `commit_professional_photo`: after the existing owner/session, tenant/staff, MIME/size/path, reservation and Storage checks, previously approved businesses commit immediately approved attachments. Replacement atomically retires the previous attachment and queues its object for existing cleanup. First-time submissions retain their current review behavior. Gallery limits remain enforced.
- `get_owner_business`: adds optional `postApprovalEditsEnabled`, based on active state, editable publication state and actual approval history. It is not a new verification workflow or client authorization source.

The one-time transition promotes only previously committed, still-stored media belonging to active, previously approved businesses. It retires superseded approved slots before promotion, preserving existing uniqueness constraints and cleanup. Suspended/inactive businesses and initial pending submissions remain excluded. Storage stays private; public projection/delivery eligibility checks stay unchanged.

Existing profile drafts are retained, rather than silently publishing older owner input. The owner's next validated Save applies them immediately without a new admin review. Web/native notices make that distinction when the capability exists. Initial onboarding text and legacy installations keep their current behavior. No design, navigation or verification workflow was recreated.

Current read-only scope: **3 eligible businesses, 3 stored pending attachments, 1 retained profile draft**. No real data was modified. [Inspection/fingerprints](evidence/post-approval-edits/inspection.json) · [Unchanged installed definitions/ACLs](evidence/post-approval-edits/preservation.json).

## Safeguards and rollout boundary

The proposal includes inspected function fingerprints and fails if they changed. It retains existing function ACLs, owner/session guards and validation; it does not change grants, RLS, triggers, indexes, public eligibility, reporting, admin suspension or initial publication/verification functions. Business-first locks serialize edit/replacement against suspension/review. Retired objects use the existing cleanup queue; no direct Storage metadata deletion is introduced.

**Still unapplied:** current database behavior and running API remain unchanged. Application code accepts the optional capability first; the SQL must only be installed after separately authorized rollout/rebuild of compatible web/API and mobile code. Otherwise older strict response parsers can reject the new field. No rollout/rebuild or SQL installation is requested implicitly by this report.

## Verification actually performed

- **527 shared tests pass**, including six offline SQL safety checks and two capability/contract regressions.
- **311 native tests pass**, including legacy-versus-enabled photo messaging.
- Mobile/web/tools TypeScript and changed-file ESLint pass.
- Read-only reinspection confirms **15 inspected installed function definitions and ACLs unchanged**.
- SQL validation here is **offline structural/guard comparison**, not PostgreSQL compilation or runtime acceptance. No claim that the new database policy is active or tested on iPhone.

After separately authorized installation, test first submission and initial admin approval unchanged; then profile/service/staff/hours/settings saves without state changes; actual JPEG/PNG logo/cover/professional upload, replacement, public catalogue/media readback and deletion; private Storage cleanup; retained draft Save; invalid files, forged/revoked sessions and tenant denial; suspension and reporting; web/iPhone restart persistence. Verify existing verification values remain identical. Do not replay older proposals or run rollback scripts that install DDL without authorization.

Safe verification commands, from the repository root:

```powershell
$node = (Resolve-Path .\.tools\node-v24.22.3-win-x64\node.exe).Path
& $node node_modules/vitest/vitest.mjs run
Push-Location apps/mobile
& $node ../../node_modules/jest/bin/jest.js --runInBand
Pop-Location
& $node node_modules/typescript/bin/tsc -p tsconfig.tools.json --noEmit
& $node node_modules/typescript/bin/tsc -p apps/mobile/tsconfig.json --noEmit
& $node node_modules/typescript/bin/tsc -p apps/web/tsconfig.json --noEmit
```

Skills: Supabase for permission/function inspection; test-driven development for compatibility regressions; verification-before-completion for fresh checks. [Current Supabase function guidance](https://supabase.com/docs/guides/database/functions) and [changelog](https://supabase.com/changelog.md) were checked; no new API/dependency was selected.
