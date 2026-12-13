# D0.1.1 migration recovery and Expo compatibility

**Final gate update (2026-12-13):** the exact corrected migration is now approved, installed once and verified; history53, actual public RPC smoke and generated-type drift/advisors pass. Both identified browser regressions are corrected and pass focused checks. See [D011_FINAL_GATES](D011_FINAL_GATES.md). Prior pending/stopped notes below are historical and superseded.

The corrected migration is **rollback-tested, not installed**. Founder approval is required before committing the corrected SQL to hosted project `pdraombytacqqseueuvf`. No migration history entry or hosted function change is retained. The taxonomy migration is not rerun.

## Confirmed SQL failures and correction

The original SHA256 was `a381b9594c65339d0d726282759b37ef26cbedf20027b1f16befcab9c8edc53a`.
PostgreSQL returned42601 inside the dynamic `EXECUTE` that creates the scheduler projection. Its complete internal query, internalposition2809 and generated CREATE FUNCTION context locate the first failure at the new CASE inside a PL/pgSQL IF condition. A minimal anonymous-block probe reproduces failure without parentheses and compiles with parentheses.

The first correction is:

```sql
last_day-first_day>(case when day_summary then 30 else 6 end)
```

Compiling that generated function exposed a second syntax error at the implicit `::date day` alias, internalposition8985. The second correction uses an explicit non-keyword alias and updates its join:

```sql
(c.starts_at at time zone 'Europe/Nicosia')::date as candidate_day
left join summary_candidates c on c.candidate_day=first_day+i
```

These are the only three changed SQL lines. The version remains `20261213080000`. All other dynamic replacements were compared against the generated function and original installed core. Independent source review found no issues and approved the corrected checksum. A narrowly scoped `.gitattributes` rule preserves LF bytes for this reviewed file on Windows; it prevents newline conversion from invalidating the checksum or exact-definition guards.

**Corrected SHA256:**

`6538b4343c44fc2636effd6844cf40aefe130d2675a927acbe8bca25b5f65a8f`

## Actual rollback-only hosted verification

- Exact designated project and installed canonical function baseline verified. The corrected migration compiled and all **38 prepared calendar assertions passed**. They exercise available/fullybooked/weeklyclosure/holidayclosure/staffabsence, duration/buffers/lead/horizon/DST, strict scope, public permissions and projection privacy. The test tenant is created inside the transaction and removed by rollback.
- Existing availability **73/73** and availability-policy **23/23** assertions passed against the corrected functions. Their original transaction fixtures are rolled back.
- Existing booking **93/93** and customer/rescheduling **27/27** assertions passed using an invocation-owned tenant. The original booking suite assumes an empty booking baseline; two pre-existing bookings caused seven unrelated global-count failures on its first unadapted run. The acceptance adapter retained all assertions and role/denial checks, moved inventory into the isolated tenant, scoped relation counts to that fixture and selected its exact customer appointment. It never deleted existing bookings or changed grants to make the suite pass. Original repository booking tests remain unchanged.
- Total focused calendar and existing-suite assertions: **254** (38+73+23+93+27).
- **16 exact comparisons** against temporary copies of the original core and original interval predicate passed, including earliest/price ordering, Any/specific staff, 3/50-offer pages and next cursors. Existing false-mode callers produce identical JSON offers and cursor values.
- Real public summary execution charges **31units** to the existing availability bucket. Both the new summary and existing offer RPC reject the same full authenticated bucket with RATE_LIMITED; failed calls do not partially consume capacity. This uses a transaction-only caller subject/counter and is rolled back.
- Three31day summaries completed in **662,637,633ms**, all below the5second development acceptance bound. These are bounded development observations, not a production capacity claim.
- After every completed rollback group, all **56 protected-table hashes**, all **12 current users**, all **51 AI reservations**, all existing function definitions/ACLs, table RLS/ACL/policies and **52 migration-history entries** remained unchanged. The new public RPC remains absent outside the test transaction. AI remains disabled with budgetzero.

No new generated hosted type or installed-schema drift claim is made for an uninstalled RPC. No advisor success is invented for pending hosted installation. Ignored server-only evidence and full error/generated SQL context are retained under `.tools/d011-calendar-*`; no user records or credentials are published.

## Expo compatibility remediation

The founder authorized exactly Expo58.1.2 -> **58.1.3** and ExpoRouter58.0.35 -> **58.1.0**, staying on SDK58. The integrity-verified published Expo58.1.3 package lists Router`~58.1.0`, ReactNative`0.88.2` and React`19.3.0` in its compatibility matrix. React and ReactNative were retained. No package check was excluded or suppressed.

Only those two direct dependencies changed. Lockfile changes are their required transitive Expo/Metro toolchain patches (26installed packages); original4space formatting is retained to avoid an unrelated whole-file diff. No new UI dependency was added.

`expo install --check` passes: Dependencies are up to date. All **108 native tests** pass after the updates, including real route navigation, native tab coverage, service sheets, calendar and existing auth/booking behavior. Mobile TypeScript and ESLint pass; the nine focused migration-source/API/contract tests pass. All six focused browser cases pass after two local timeouts were rerun successfully in isolation, including the live-shaped calendar, Greek/dark demo, profile/sheet, guest booking and recovery. No assertion, timeout or retry was changed. GitHub push/PR workflow results are reported with the PR checks/handoff.

Large exports are left to existing GitHub CI rather than duplicated locally. Disk was checked before installation/testing; existing local work and previous valid screenshot evidence are preserved.

## Preview and gates

From the existing worktree in PowerShell:

```powershell
$env:PATH='C:/Users/Pavlos/Documents/appointoSaaS/AppointoSaaS/.tools/node-v24.22.3-win-x64;'+$env:PATH
# Browser preview
npm run dev:web --workspace=@rantelio/mobile -- --port 8082 --max-workers 2
# Expo Go on the same local network; scan the displayed QR code
npm run dev --workspace=@rantelio/mobile -- --port 8082
```

The browser demo is `http://localhost:8082/?preview=synthetic`; service details and the calendar are reached through BusinessProfile -> Bookappointment -> service/professional. Until hosted approval, live reason classifications remain unavailable and use the conservative existing fallback. The explicitly synthetic preview demonstrates all date states.

Physical iOS/Android execution is not claimed. No merge, deployment, paid service, Stage1.8 changes or D0.2. Next gate: founder approval of this exact corrected checksum before hosted application, followed by final visual/device review.
