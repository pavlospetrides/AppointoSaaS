# Onboarding saves and seven-step redesign

**PR #24 SDK/CI follow-up (2026-12-22):** only five Expo-compatible direct dependency pins and their lockfile closure updated. Fresh install/full `npm run verify` pass (430 shared, 194 native tests; all builds; Doctor **20/20**), and all **104 browser regressions pass**. [Report and exact iPhone PowerShell commands](PR24_SDK_CI.md); final-head GitHub results are recorded on PR #24. Seven-stage UI, persistence/navigation/booking protections and SQL proposals are unchanged. Physical iPhone acceptance remains open; no SQL, real-business changes, merge/deploy or progress change (18/21). PR #24 remains draft. Earlier SDK failures below are historical.

Prepared from merged main `00b6a042471dca69ab4d0e1311d6631ddbe44c4e` on `fix/onboarding-saves-redesign`. PR #23 is historical and was not rewritten. Physical-device acceptance remains open. No schema/history repair, migration application, real-business edit, merge or deployment is included.

## Findings and behavior

Read-only inspection of the four installed profile/publication/readiness functions confirmed that `pending-` slugs block approval, descriptions currently need 20 characters, and website/email are optional. The installed publication RPC checks profile readiness; the mobile flow additionally checks canonical booking readiness. The proposed SQL below would enforce that configuration requirement at the RPC boundary too.

Previously, profile RPC errors became a generic save error, editors were keyed to every authoritative reload, and success did not compare the saved profile against the submitted values. Edits could therefore disappear during reconciliation without a reliable explanation. The fix:

- Generates a stable public slug from the business name and full business ID; existing valid slugs are retained. Advanced editing remains available, and the database uniqueness constraint supplies definitive collision feedback.
- Normalizes bare domains to HTTPS, rejects unsafe URLs and invalid contact fields, and focuses inline profile errors. Empty website/email remain valid.
- Keeps current native input values in synchronous refs. Save callbacks read those values, and editor drafts survive navigation/restart in the existing actor/business-scoped storage adapter: SecureStore on devices, local storage on web.
- Uses a separate mutable draft namespace, outside the immutable booking-recovery prefix. A regression using the real double-buffered secure-storage adapter fails with the recovery prefix and passes with the mutable prefix. Bursts of edits are coalesced before Keychain writes; booking receipts remain immutable and unchanged.
- Removes reload-driven editor remounts. Uncertain operation receipts retain their original request key; confirmed recovery clears the corresponding editor and prevents another creation.
- Compares authoritative profile values, service/staff fields and assignments, settings, exception target/times, and weekly intervals before announcing success or advancing. Submission requires an authoritative `pending` reload. Duplicate taps remain fenced by the existing operation locks.
- Blocks submission while any editor has unsaved changes. Success from one step is cleared when moving to another step.

The seven native stages share scoped ivory/ink/cobalt tokens, existing dark-theme support, compact controls, accessible segmented navigation and a keyboard-aware persistent action. Hours use native switches, expandable days/breaks, owner-approved extensions and a separate view of persisted weeks. Missing schedules explicitly say “not configured”; they are never presented as seven confirmed days off. Review uses six compact expandable rows with direct editing, exact missing requirements and separate optional appearance controls. Greek and English are supported.

The existing platform-specific web time input and iOS/Android picker callbacks are retained. The universal Expo switch was considered; the native React Native switch preserves a separate accessible label without displaying a long label inside the compact weekday row. No dependency or package-lock changes were needed.

## Verification

- Shared suite: **430 passed** (`npm test`).
- Native suite: **194 passed**, including both original iOS/Android picker callback/unmount cases (`npm run test:mobile`).
- Root typecheck and lint: passed. Profile normalization, phone formatting, exception reconciliation and stale-success regressions include observed failing checks before correction.
- Configured Android/iOS/web export and Next production build: passed. Final browser acceptance used the static Expo export to avoid the development Metro SSR cache error encountered during repeated source changes. The credential exposure check passed across 205 public artifacts.
- Installed HTTP acceptance: **18/18 passed**, including actual `draft` → `pending` reload confirmation, three independently persisted professional schedules and explicit extended-hours authorization. [Machine-readable results](evidence/onboarding-saves/results.json). This runner provisions only its own synthetic owner/business, uses actual installed RPCs, and checks original protected tables plus function definitions/ACLs and migration history after cleanup. Normal shared anonymous quota increments are disclosed rather than reset.
- **Open verification gate:** `check:mobile` fails and Expo Doctor passes **19/20** because the unchanged main-branch pins differ from the current SDK map: `@expo/ui`58.1.2→~58.2.0, `expo`58.1.3→~58.1.4, `expo-notifications`58.1.11→~58.1.12, `expo-router`58.1.0→~58.1.1, and `jest-expo`58.0.16→~58.0.17. No dependency or lockfile changes, check suppression or exclusion were made. Full `npm run verify` cannot be claimed green while this existing compatibility gate remains open.

Reproduce the installed flow with pinned Node and the existing ignored development credentials for `pdraombytacqqseueuvf`. First terminal, export and serve the local test artifact:

```powershell
node scripts/onboarding-save-preview.ts --export
```

Second terminal:

```powershell
node scripts/onboarding-save-acceptance.ts --installed
```

No endpoint is mocked. Earlier interrupted Metro runs and the retained-route selector correction are development harness failures, not physical-device acceptance. Screenshots are actual synthetic-fixture UI, not rendered mockup images.

| Stage | English / light | Greek / light | Greek / dark, 320px |
|---|---|---|---|
| Business details | [Screen](evidence/onboarding-saves/01-business-details.png) | [Screen](evidence/onboarding-saves/el-light-01.png) | [Screen](evidence/onboarding-saves/el-dark-320-01.png) |
| Location | [Screen](evidence/onboarding-saves/02-location.png) | [Screen](evidence/onboarding-saves/el-light-02.png) | [Screen](evidence/onboarding-saves/el-dark-320-02.png) |
| Services | [Screen](evidence/onboarding-saves/03-services.png) | [Screen](evidence/onboarding-saves/el-light-03.png) | [Screen](evidence/onboarding-saves/el-dark-320-03.png) |
| Team | [Screen](evidence/onboarding-saves/04-team-populated.png) | [Screen](evidence/onboarding-saves/el-light-04.png) | [Screen](evidence/onboarding-saves/el-dark-320-04.png) |
| Hours | [Screen](evidence/onboarding-saves/05-team-hours-editor.png) | [Screen](evidence/onboarding-saves/el-light-05.png) | [Screen](evidence/onboarding-saves/el-dark-320-05.png) |
| Booking preferences | [Screen](evidence/onboarding-saves/06-booking-preferences.png) | [Screen](evidence/onboarding-saves/el-light-06.png) | [Screen](evidence/onboarding-saves/el-dark-320-06.png) |
| Review | [Screen](evidence/onboarding-saves/07-review-ready.png) | [Screen](evidence/onboarding-saves/el-light-07.png) | [Screen](evidence/onboarding-saves/el-dark-320-07.png) |

Additional evidence: [persisted three-person week](evidence/onboarding-saves/05-team-hours-summary.png), [missing contact](evidence/onboarding-saves/07-review-missing-contact.png), [confirmed submission](evidence/onboarding-saves/08-submitted.png).

## Separate SQL proposal — not applied

[Proposal](../supabase/proposals/onboarding-optional-description.sql), SHA256:

`768be18addd6759055bd492b8cd83fda909a9db33a24fefb9daebff7285d978d`

This makes marketing descriptions optional and adds canonical configuration readiness to publication requests. It retains owner authorization, draft locking, contact/location requirements, approval status and audit insertion. It sits outside the automatic migration directory and has **not been executed**, even in a rollback transaction. Separate founder approval, SQL verification and migration registration are required before applying it. Until then, the UI accurately explains the installed 20-character description rule and the public phone requirement for customer contact. Website, email, logo and card appearance remain optional now.

## Physical iPhone checklist — founder execution required

Use this branch, pinned Node24.22.3/npm11.19.1, the existing ignored public Supabase configuration for the designated development project, and an Expo Go version supporting the installed SDK. From the repository root:

```powershell
npm exec --workspace=@rantelio/mobile -- expo start --lan --port 8183 --clear --go
```

Use the same Wi-Fi and scan the QR code. Optional private-logo upload/preview needs an existing approved HTTPS web/API origin; a phone's localhost is not the computer. Do not introduce a tunnel, deploy anything or apply the SQL proposal for these checks.

1. Resume the existing business without recreating it. Enter `example.com` and press Save & Continue once while the keyboard is open. Expect Step 2 and a normalized website/public slug after restarting the app.
2. Enter an invalid website/email/phone and an already-used slug. Expect an exact inline error, focus on that field, retained text and no navigation. Correct it and retry once.
3. Background/force-close after an unsaved edit; reopen the same owner/business. Expect the draft. Navigate away and back. Step 7 must block submission until it is saved.
4. Test denied location permission and manual address entry, then successful GPS detection and manual correction. No coordinates should be invented.
5. Add/edit a service with comma-decimal EUR price, duration and both buffers. Add a professional once despite repeated taps. Restart and confirm the same saved records and assignments.
6. Exercise both solo mode and a three-person team. Confirm switching modes preserves existing professionals and does not create login accounts.
7. Set normal business Monday09:00–17:00; set Maria09:00–17:00, Giorgos09:00–19:00 and Kostas10:00–16:00. Explicitly approve Giorgos's extended customer bookings. Add two breaks and copy a day. Confirm each actual native picker callback, including confirming and immediately pressing Continue.
8. Press Continue once: expect Step 6. Back/restart must show the exact saved weeks, gaps and authorization. A never-configured professional must not show a confirmed all-off week.
9. Lose connectivity during saving, restore it, and recover the same pending operation. Expect preserved edits, no duplicate record/receipt and automatic continuation of the original hours-save intent. Repeat during same-account session refresh.
10. Change/reset booking defaults, save, reopen and confirm the values. Finish with blank optional website/email/logo/card customization; only genuine required records may block review.
11. Remove a required contact field, save and open Step 7. Expect the exact missing field and working edit navigation. Restore it, submit once and confirm `pending` after restart; the business must not become published.
12. Repeat the main flow in Greek/English, light/dark, with larger system text and VoiceOver. Check the keyboard, safe-area footer, scroll position, touch targets, day expansion and bottom action on the physical phone. Record iOS/Expo Go versions and any failing step.

Skills used: Systematic Debugging; Expo Router; Expo Native UI / Expo UI reference; Expo Design System; Supabase and PostgreSQL Best Practices; Test-Driven Development; Verification Before Completion. No unrelated skill workflow, dependency installation or external integration was introduced.
