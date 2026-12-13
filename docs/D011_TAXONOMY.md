# D0.1.1 permanent category proposal

Founder approved only the reviewed additive migration and verification. It was applied once to the verified healthy `rantelio` project `pdraombytacqqseueuvf` on 2026-12-12, with exact history version `20261212183254`. Hosted taxonomy support is verified. Postgres 17 and the original Hair/Fitness records remain intact. This is not deployment or founder visual approval of D0.1.1.

## Authoritative mapping

`public.categories` remains the identifier/slug/bilingual-label authority. New private metadata supplies display order, icon and legacy status. `list_platform_categories()` returns the actual database IDs and all fifteen ordered records independently of business inventory. Clients have no fallback identifier list.

| Order | Canonical slug | English | Greek | Icon | Existing status |
|---|---|---|---|---|---|
| 1 | barbers | Barbers | Κουρεία | barber | Add |
| 2 | hair-salons | Hair salons | Κομμωτήρια | salon | Add |
| 3 | beauty | Beauty | Αισθητική | beauty | Add |
| 4 | nails | Nails | Νύχια | nails | Add |
| 5 | massage | Massage | Μασάζ | massage | Add |
| 6 | nutritionists | Nutritionists | Διατροφολόγοι | nutrition | Add |
| 7 | fitness | Fitness | Άσκηση | fitness | Preserve |
| 8 | dental | Dental | Οδοντίατροι | dental | Add |
| 9 | physiotherapy | Physiotherapy | Φυσικοθεραπεία | physio | Add |
| 10 | wellness | Wellness | Ευεξία | wellness | Add |
| 11 | tutors | Tutors | Ιδιαίτερα μαθήματα | learning | Add |
| 12 | pets | Pets | Κατοικίδια | pets | Add |
| 13 | other-services | Other services | Άλλες υπηρεσίες | services | Add |
| 14 | hair | Hair | Μαλλιά | hair | Preserve; legacy |
| 15 | learning | Learning | Μάθηση | learning | Add; legacy |

The requested thirteen categories coexist with two broader legacy categories. Hair is not silently relabeled or mapped to either Barbers or Hair salons; Learning is distinct from Tutors. Existing Fitness Greek label Άσκηση remains unchanged instead of replacing it with Γυμναστική. If any proposed slug already exists, its actual ID and labels are preserved. Newly inserted IDs use the existing database UUID default and remain stable on reapplication. Inspected hosted IDs are `20000000-0000-4000-8000-000000000001` for Hair and `20000000-0000-4000-8000-000000000002` for Fitness. No other category records existed at inspection.

## Proposed migration and security

`supabase/migrations/20261212183254_platform_taxonomy.sql` inserts missing category rows with `ON CONFLICT(slug) DO NOTHING`; it would add thirteen rows to the inspected database. It creates `private.platform_category_metadata` with a category FK, unique positive order, constrained icon and legacy marker. Metadata inserts also preserve existing records on conflict. No existing category/business/service is updated or deleted. Business and service category FKs remain unchanged.

The private table has enabled/forced RLS and no client or service-role grants. The parameterless stable public RPC uses an empty search path and a narrow security-definer projection because anonymous callers cannot access the underlying private metadata. Execute is explicitly revoked from PUBLIC and granted only to `anon`/`authenticated`. Its six public fields are `id`, `slug`, `name`, `displayOrder`, `icon`, `legacy` (with the bilingual name object); no business or customer data is queried. No public table grants or write endpoints are added.

Existing `list_marketplace_categories()` and its inventory consumers remain unchanged. `list_public_categories()` remains available. The shared `listPublicCategories` API now projects the new ordered taxonomy back into its original `{id,slug,name}` shape, so existing web onboarding, business editors and service editors consume valid actual category IDs without individual UI changes.

One private marketplace category predicate changes: registered canonical slugs match the service's exact stored category slug. This prevents the existing Barbers→Hair normalization alias from showing generic Hair inventory in an empty Barbers category. The migration makes a guarded replacement in the actual current function definition, preserving the later distance-sorting coordinate restriction and every other predicate. Noncanonical free text/Greeklish category aliases retain their previous behavior, as do free-text search, eligibility, price, location, staffing and booking checks. Businesses and services are never automatically reclassified; owners must explicitly choose a suitable category for each. Existing generic Hair discovery remains accessible under `hair`.

## Verified hosted execution

Reviewed migration SHA256: `01ffd7a1d7ef13bcedae6cd9fbc2522ac19ea8b1a4dbad7852b3052aa89bf1e9`. The task-specific server-only runner required this exact checksum, filename/version, pinned endpoint and Node 24.22.3, the frozen baseline checksum, exactly 51 prior history entries and exactly one pending file. The legacy synthetic-only helper could not represent the founder's authorization to preserve all ten existing users; it and its saved allowlists were left unchanged. A separately reviewed invocation-specific runner instead froze and compared all existing Auth records and protected application data. It executed only the reviewed SQL and appended its exact migration-history entry in one transaction. Preservation was checked before commit, after commit and again after rollback-only tests. No replay, reset, seeding or other migration occurred. Idempotence is encoded by conflict-preserving inserts and an already-patched-function no-op; the hosted migration was intentionally not applied a second time.

Actual hosted results:

- Taxonomy SQL **36/36** and existing marketplace SQL **19/19**, both rolled back. Checks cover anonymous/authenticated reads, private-table/mutation denial, actual IDs/labels, ordering, empty Nutritionists/Barbers categories, legacy aliases, exact category isolation, distance/relevance behavior and new draft onboarding with a valid canonical FK.
- Tests never update an existing service/business, even temporarily. Read-only composite row copies exercise Nutritionists classification and coordinate-free locations. Onboarding creates only a new transaction-scoped draft and owner membership; both roll back. An ambiguous test-only slug reference was qualified during the first actual SQL run.
- **54 existing table hashes unchanged**, including all ten users, sessions/identities/refresh tokens, business/service rows and classifications, bookings/events, notifications/privacy settings and all **51 AI reservations**. The two original complete category rows are unchanged; thirteen category records and fifteen private metadata records were added. Only autonomous scheduler nonce table `private.notification_invocations` is excluded from static preservation because it advances independently.
- AI remains disabled with daily budget zero. All twenty inspected existing AI/marketplace/onboarding function definitions, grants and configurations are unchanged. The private matcher equals the exact reviewed single-predicate replacement; its ACL and configuration are unchanged.
- History matches **52** local migrations with the exact approved new version. Public database types were generated from the actual hosted schema and a second generation passes drift checking. SQL advisors report **No issues found**.
- Before/after business/service classification SHA256: `18c0ed737c2fa64536b46f2352177357a46e99963dc35c15d629855a9079768c`. Before/after AI reservation SHA256: `10959b444c5682eb6eb640bbbdc49a2bfd409d667277595042fa39730bc193a5`.

Ignored local evidence: `.tools/d011-before.json`, `.tools/d011-after.json`, `.tools/d011-applied.json`, `.tools/d011-verified.json`, `.tools/d011-advisors.txt` and the reviewed task-specific runners. These contain counts/hashes, public taxonomy metadata and technical function evidence, never raw Auth rows or credentials.

Local verification: focused API tests first failed before implementation; all **140 contracts/API tests** passed across 25 files. Both workspaces pass lint and TypeScript checks. An additional focused offline AI/shared compatibility run passed **121/121** without provider calls. No AI SQL suite that enables AI or touches the historical ledger was run.

## Home rail and focused category entry

Live Home loads `listPlatformCategories` independently of inventory and renders all fifteen actual records with their database icon keys. The rail keeps the existing Home position/layout, adds a compact localized heading and swipe hint, uses light white/dark surface tiles and wraps long Greek labels. The explicitly separate `@rantelio/preview` metadata snapshot is used only in opted-in synthetic mode, never as a live fallback.

Category links carry a schema-validated discovery payload/current city plus `categoryEntry=<canonical slug>`. The focused entry validates the payload/category match and confirms the slug against actual public taxonomy metadata before searching. Existing `LiveCatalogue` owns the single search request and existing result/filter behavior. Loading, network, rate limiting, no slots and genuinely empty results remain distinct. The Nutritionists empty view includes the selected city, category icon and explicit action that clears category/pagination while retaining location and other constraints. Unsupported synthetic categories stay empty instead of falling back to all providers; legacy Hair remains supported.

Focused native Home/category tests: **21/21**. Focused Playwright Home/category acceptance: **5/5** on the existing Metro preview, including horizontal scrolling, query/city preservation, pagination/retry, network/empty/image fallbacks, EN/EL/light/dark and narrow/wide layouts; the scoped accessibility check passes. The Windows worktree Jest invocation overrides test matching with `--testMatch '**/src/**/*.test.tsx'` so it actually discovers the tests; no configuration/dependency changes were needed.

Actual implementation screenshots are in `docs/evidence/d011-taxonomy/`. Browser network tests intercept all hosted calls and use explicitly fictional network fixtures; the `*-synthetic.png` files use the opt-in preview. These screenshots show the running implementation, not hosted inventory or physical-device evidence. Original D0.1 screenshots are preserved.

Skills used: Supabase for public RPC/grant boundaries and current documentation; Supabase Postgres best practices for schema/RLS; test-driven development and verification-before-completion for focused shared behavior checks. No dependencies or SDK versions changed.
