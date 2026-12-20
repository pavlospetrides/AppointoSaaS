# D0.2.2 professional onboarding

**Superseded installation gate:** the exact founder-approved migration is now installed and verified. See [D022_FINAL_HOSTED](D022_FINAL_HOSTED.md) for actual installed RPC acceptance and [phone instructions](D022_PHONE_ACCEPTANCE.md). Pending-installation statements below are historical.

Prepared on `fix/d022-professional-onboarding-ux` from merged PR22/main `261a233`. This is a draft implementation for founder review. Hosted migration installation and physical-device acceptance remain separate gates. No merge, deployment, D0.3 or Stage1.8 changes are authorized by this work.

## Root causes and corrections

- Step3 mixed record creation with Continue validation: an empty creation form could be validated again after Add. Hidden location/category assignments also prevented ordinary service entry. The six-field form now derives safe defaults from saved business data; confirmed records appear above it, and Continue validates existing configuration without another create.
- Professional creation exposed qualifications/account linking and reset form state around asynchronous reloads. Add now reconciles the authoritative list before collapsing. Solo creates/reuses an owner-linked professional; team adds bookable profiles without Auth accounts. Existing explicit qualifications survive edits; management still exposes their canonical configuration.
- Technical interval controls made ordinary breaks difficult. The weekly editor converts working days and multiple breaks into canonical intervals. All dirty locations/professionals are submitted in one receipt-bound batch, including hidden targets. Copy actions identify overwritten destinations and copy independent values.
- Review caught two schedule defects: post-midnight fragments could retain the previous weekday, and saving an exception could clear unrelated weekly drafts. Both are corrected. Holidays cannot be silently discarded by Continue.
- Step navigation now records the current step in the URL. Initial mobile loading completes before editing is enabled; URL step changes no longer restart initialization or restore stale pending state. Web URL synchronization skips unchanged URLs and preserves router history state. Save & Exit uses authoritative persisted readiness on subsequent login. Uncertain operations retain their original actor/business/request identity after restart.
- Card review caught stale asynchronous business/image loads and clean palette refresh issues. Actor/business/lifecycle checks discard old loads, and updated preferences refresh only clean editors. OS picker results after unmount cannot upload for another actor.

## Resulting experience

Seven steps remain. Step1's model and controls are preserved. Step2 offers a one-shot, user-initiated location request with editable address/city/district and manual entry. iOS/Android use `expo-location` foreground permission and OS reverse geocoding. Web uses browser geolocation and the prepared server-side Google Geocoding adapter. There is no map, Places request, navigation or tracking. A missing provider key, denied permission, timeout or partial address leaves manual completion available; genuine coordinates are retained unless manual entry is explicitly selected.

Services show EUR prices, durations and buffers. Solo and team flows differ, with safe new-record assignments and protected existing records. Monday-first schedules support days off, split shifts, several breaks, overnight hours, individual schedules, day/week copying and business/staff holidays. Native uses iOS wheel/Android dialog controls; web uses accessible date/time inputs. DST occurrence choices appear only for ambiguous times.

The saved review has readable sections and Edit links, optional validated logo upload and optional card customization. Submission retains moderation: it requests approval, without publishing or granting verification. The existing business hub links to ongoing management and My Rantelio Card.

The original local GGMarket `components/ui/lanyard-badge.tsx` supplies the rope simulation, ring, buckle, card geometry, drag/swing and flip behavior. `packages/card-ui` adapts its artwork and sizing without introducing Tailwind/shadcn. Four independent colors, presets, reset and validated text contrast are saved per business. Only saved public business metadata crosses the native bundled Expo DOM boundary; Auth tokens remain outside it. Animation stops when inactive, offscreen, backgrounded or reduced motion is requested. Native exports include the DOM sub-bundles; these are not physical-device execution evidence.

## Exact migration awaiting approval

Filename: `supabase/migrations/20261214120000_business_setup_preferences.sql`

SHA256: `63ae243bc4dbed0d86ecc0f61b76c79c427f592b27809c6f30389c082679e796`

The migration adds:

1. `private.business_setup_preferences`, keyed by business with cascading FK, nullable `solo`/`team` mode, four validated card colors and update timestamp. Forced RLS and revoked direct table grants keep all access behind owner RPCs.
2. Private/public get/save preferences functions. Verified session, live owner authorization, expected actor, business lock, strict JSON/hex checks and minimum 4.5 text/background contrast are enforced server-side. Partial mode/color updates preserve the other preference. Solo mode rejects a business with multiple active professionals.
3. Private/public `save_onboarding_schedules` wrappers. They validate target count/payload/interval bounds and duplicate targets, lock the business, then call the existing `replace_weekly_hours` for each target within one transaction. Existing D021 receipt storage supplies actor/business/request digest, replay and conflicting-key rejection. A failed target rolls back all previous targets and produces no successful receipt.
4. Fixed function search paths and authenticated-only execution grants. Public wrappers use invoker security; narrowly scoped private implementations enforce the existing session and owner boundaries.

It does not replace installed D021 SQL, backfill businesses, alter moderation, relax booking constraints, grant employee access or introduce destructive retention. Added public contract signatures are explicitly marked as prepared pending installation; generated hosted type drift for these signatures cannot be asserted before approval.

`node scripts/onboarding-d022-cloud.ts --rollback-only` passed **19 actual hosted SQL assertions** against pinned development project `pdraombytacqqseueuvf`. The exact migration ran inside a rolled-back transaction. All54 protected table snapshots,24 canonical function definitions and54 history entries were unchanged, and proposed objects were absent afterward. Historical D02149-assertion evidence was retained without replaying its installed migration. Exact results: [rollback-sql.json](evidence/d022/rollback-sql.json).

**Do not install this migration without separate explicit founder approval of this filename and checksum.** New preferences and batch RPCs are deliberately unavailable on the unchanged hosted schema; clients report failure rather than pretend persistence succeeded.

## Verification and evidence boundaries

- Shared/tool tests:416 passing. Native component tests:152 passed across29 suites; the subsequently changed wizard passed15/15 including initialization, plus2 added same-page uncertain-retry regressions for service/staff. Native components mock transports/OS APIs; they are not device or hosted integration tests.
- Full lint and all-workspace TypeScript passed, with affected-file rechecks after corrections. The104-case browser run passed102 and identified two local harness issues: an inlined3101 test origin instead of3000, and a trace teardown collision from an overlapping runner. After rebuilding with the correct fixture origin and separate artifacts, the affected admin and notification checks passed3/3. No assertions were weakened or tests removed; CI runs the canonical configuration. The existing main-worktree Expo8081 process was preserved, so local regression used8183. Next production build passed during that corrected run. See verification.json and the PR checks.
- Android/iOS/web export, including bundled DOM pages, passed. Expo dependency compatibility passed and Doctor20/20 passed.
- Expo-browser acceptance:21 checks, including actual lost-response/restart recovery, service editing, complete-week copying and independent schedules. Six of those checks exercise actual canonical availability, buffers, breaks, leave, closure and confirmed-booking preservation against UI-produced records in a rolled-back publication/booking fixture. A focused native-browser card journey passed3 checks for narrow-screen dragging, reduced-motion flipping and Greek/dark controls at320px. These remain Expo-browser evidence.
- Web acceptance:15 checks with actual hosted Auth, profile/location, D021 service/staff/policy receipts, canonical weekly persistence, media/Storage and moderation requests. Save & Exit/logout/login, holiday-before-weekly-save, Greek/dark/reduced-motion controls at320px and authoritative metadata refresh are included.
- Browser acceptance explicitly mocks only proposed preference transport, proposed atomic-batch transport, simulated coordinates and Google address response. The batch fixture forwards real existing schedule writes; it does **not** prove atomic HTTP execution. The19 SQL assertions separately prove atomic transaction behavior in ROLLBACK. No unmocked installed-new-RPC success is claimed.
- Generated-link verification exercises real hosted Auth without SMTP delivery. No real Google request/key, physical device, simulator or deployed application is claimed.
- Synthetic fixtures use captured invocation-owned identifiers and metadata. Cleanup removes only their own accounts/businesses/media. Original records remain protected by snapshots; additive anonymous marketplace rate-limit counters are retained and explicitly reported, never deleted as shared quotas.

The screenshots in [evidence/d022](evidence/d022) are labelled `web-*` and `native-browser-*`. They show fictional invocation-owned test businesses, never production inventory. Failure screenshots are diagnostic and excluded from delivery.

## Focused security review

Reviewed owner/session checks and revocation, cross-tenant IDs, actor-bound retries, payload bounds, atomicity and receipt conflicts, grants/RLS/search paths, cookie CSRF and explicit native bearer transport, private response caching, media validation/ownership, stale actor transitions, token-free bundled DOM props and foreground-only location permissions. SQL checks reject forged actors, cross-tenant reads/writes, revoked owners/sessions and direct table access. Existing canonical booking protections are reused.

Google's key is server-only `GOOGLE_GEOCODING_API_KEY`; leave unset until the founder configures an approved, restricted Geocoding key. No API activation or purchase occurred. Optional `EXPO_WEB_ORIGIN` permits an exact browser-origin bearer handoff; production CORS has no wildcard or cookie credential grant. Native media requests verify the current actor and carry `expectedActorId`. DOM props contain display metadata/colors and callbacks, never session credentials or private contacts. Card sharing is private by default and includes a public URL only for published businesses.

Credential exposure scan passed204 public artifacts. Dependency audit remains25 moderate, zero high/critical; no broad dependency upgrade was introduced. Existing security/receipt retention limitations remain documented in D021 evidence.

## Preview and configuration

Use the repository-pinned Node24.22.3/npm11.19.1. From this worktree:

```powershell
npm ci
npm run dev:web
npm run dev:mobile -- --lan
# Expo browser, separately:
npm run dev:mobile:web
```

Keep ignored development credentials pointed only at `pdraombytacqqseueuvf`. Set `EXPO_PUBLIC_SITE_URL` to the reachable web origin (a LAN HTTPS/dev origin on a phone, not phone-local localhost). Web media uses the existing server-only development secret configuration. Never put that secret or the Google key in `EXPO_PUBLIC_*`/`NEXT_PUBLIC_*`. Native location/media plugins require a matching native build when Expo Go lacks the installed native modules; no EAS build or paid service was started.

After separately approved migration installation, verify installed RPC signatures/type drift and run unmocked preference/batch tests before device acceptance. Hybrid evidence does not remove this gate.

## Founder physical-device acceptance (not executed)

On both iOS and Android, in English/Greek and light/dark:

1. Start professional signup, verify the email and confirm automatic onboarding. Recover an existing verified account and reopen its saved business.
2. Confirm Step1, deny location permission then enter a manual address. Retry with permission granted; confirm or correct OS-detected address/city/district. Test unavailable location and keep manual completion usable.
3. Add two services, edit one, interrupt a save and retry. Confirm a single record, preserved fields and exactly one-step Continue after the empty form collapses.
4. Create solo profile, restart and confirm no duplicate. Switch to team, add/edit/remove a professional, include the owner and verify existing qualifications remain intact in management.
5. Set two breaks, a split/overnight shift and Sunday off with native pickers. Copy a day, a whole week and selected team schedules; edit destinations independently. Save a holiday before saving dirty hours. Confirm every hidden schedule survives Continue.
6. Add full-day, multi-day, partial and individual staff leave with calendars. Verify working offers and absence during breaks/leave/closure. Attempt a conflicting change around a confirmed booking and confirm explicit refusal with the booking preserved.
7. Save & Exit, kill the app, reopen, logout/login and resume. Complete preferences, inspect every review section/Edit link, upload/replace/remove a logo and submit without a logo. Confirm pending approval, never automatic publication/verification.
8. Open the card from review and hub. Drag/swing/flip at narrow widths; customize all four colors, restart and verify server persistence. Edit business metadata and revisit. Test reduced motion, background/foreground, scrolling offscreen and leaving/reopening the screen. Confirm no clipped card, stale previous business, token URL or animation running offscreen.

The draft must remain open until these gates and founder acceptance are complete. Ordered progress stays18/21; Stage1.8 remains separate and unchecked.

## Delivery inventory and skills

Changes span platform wizard/holiday/location/logo/card components, shared domain/contracts/API client and card package, one additive migration, focused tests and labelled evidence. The PR file list is the exact changed-file inventory. The founder's main-checkout lockfile and previous worktrees were preserved.

Applied skills: systematic debugging/TDD for reproduced defects; brainstorming/planning/executing-plans for the approved brief; using-git-worktrees for isolation; Expo overview/UI/DOM for compatible controls and bundled card; Supabase for authorization/SQL; Next client-boundary guidance; requesting/receiving-code-review for the focused independent review; verification-before-completion and finishing-a-development-branch for tested draft delivery. No additional agent work was needed during final verification.
