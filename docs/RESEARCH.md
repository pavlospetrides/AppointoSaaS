# Research and decision record — Step 2 (2026-11-30)

Product basis: docs/PRODUCT.md. The architecture is a design decision for a solo developer; the following primary technical references were reviewed. Recheck docs and actual package compatibility during implementation. No production infrastructure or pricing commitments made.

- Expo monorepos: https://docs.expo.dev/guides/monorepos/ — supports workspace layout; use one root lockfile and platform compatibility checks.
- Expo cloud builds: https://docs.expo.dev/build/setup/ and https://docs.expo.dev/build-reference/build-with-monorepos/ — EAS config belongs to mobile app.
- Store submission: https://docs.expo.dev/deploy/submit-to-app-stores/ — EAS submission supports Windows workflow; store review and device validation still required.
- Supabase Expo: https://supabase.com/docs/guides/getting-started/quickstarts/expo-react-native — use client with public key and RLS.
- Supabase RLS: https://supabase.com/docs/guides/database/postgres/row-level-security and https://supabase.com/docs/guides/database/secure-data — grants and RLS are distinct; least privilege.
- Supabase functions: https://supabase.com/docs/guides/database/functions and https://supabase.com/docs/guides/functions — transactional SQL vs secret-bearing Edge logic.
- PostgreSQL range types: https://www.postgresql.org/docs/current/rangetypes.html — exclusion constraints prevent overlap; verify against actual hosted version, not latest manual alone.
- Next.js authorization: https://nextjs.org/docs/app/guides/authentication — check authorization at every mutation/data boundary.
- OpenAI function calling: https://developers.openai.com/api/docs/guides/function-calling — strict schemas and server execution; model is not source of slots.
- Expo notifications: https://docs.expo.dev/push-notifications/sending-notifications/ — server delivery and receipts handling.

Supabase markdown changelog and Vercel monorepo markdown could not be fetched in this research run; check https://supabase.com/changelog and https://vercel.com/docs/monorepos at relevant implementation gates. No exact versions asserted before compatibility test.

## Decisions
D01: one Expo customer app, responsive Next web for providers/admin/public pages; native provider app deferred.
D02: one Supabase database and SQL scheduler; no separate Node/Python server. Coarse business lock + exclusion constraint to prioritize correctness; benchmark before redesign.
D03: npm workspaces; Zod typed contracts; share tokens, not all UI. SQL remains authority.
D04: email verified accounts to book; guest public browsing; authenticated AI to control costs.
D05: one service per booking, one location UI initially, staff-level scheduling; pay at venue; no deposits/subscription billing MVP.
D06: 15-minute default slot grid, 60-minute lead, 60-day horizon, 24-hour cancellation cutoff configurable; validate with pilots.
D07: AI read-only, real results, confirmation outside chat; no agent frameworks or vector DB.
D08: initial English/Greek, manual city and optional location; Cyprus timezone and euro.
D09: local development then isolated staging and founder-approved launch. No production or real data yet.
Open founder decisions: final name/domain/trademark, pilot participants, pricing, exact provider plans and email vendor, retention/privacy legal review, store accounts and identifiers. Do not block local foundation for these; block dependent release features.

## Official naming and GUI decisions — Stage 0.1 (2026-11-30)

- D15 (founder decision): **Rantelio** is the official product name, replacing **Appointo**. Rename active workspace scopes to `@rantelio/*`, mobile display name/slug to Rantelio/rantelio, development scheme to `rantelio-dev`, and active branding, metadata and documentation. Preserve historical Stage 0.0 evidence and Git history. The existing GitHub repository/folder name remains unchanged; no domain/trademark registration, publication or visibility change authorized.
- D16 (implementation choice): warm ivory/ink/cobalt identity with a dark charcoal counterpart; system sans for dependable Greek coverage and native text scaling. Original loop-R monogram, wordmark SVG and 1024px PNG app icon concept in `assets/brand` and mobile assets. Preliminary visual assets do not imply trademark clearance.
- D17: add focused shared `@rantelio/i18n` and `@rantelio/preview` packages. All fixture entities explicitly synthetic; no ratings/testimonials invented. Favorites/preferences/drafts are session-only. UI submissions for auth, booking and business/admin mutations are disabled; AI is an explicitly labeled illustrative UI without API calls. These packages must never become a production fallback.
- D18: Expo Router JS tabs/Stack and React Native primitives keep the requested StyleSheet-compatible architecture and support the same browser preview. The Expo Native UI skill's suggested additional `expo-ui` skill is unavailable locally; native-only UI dependencies were not introduced for this cross-platform GUI. SDK-compatible expo-image, react-native-svg and expo-system-ui add imagery, shared line icons and Android theme support.
- D19: the public landing uses the dealt split-stage direction, with category selection changing the illustrative hero image and demo business. No ornamental entrance sequence or autoplay video: the founder asked to avoid unnecessary animation. The taste inspector's still-page rule is intentionally excepted; warm ivory is deliberate, not an unreviewed palette fallback. All headline/overflow/contrast findings must still be fixed.
- SDK 58 custom HTML requires `useServerDocumentContext()` head/body nodes and attributes; omitted nodes prevent CSS/JS hydration. Browser regression tests caught this and the wrapper was corrected against [current Expo documentation](https://docs.expo.dev/router/web/static-rendering/). Native route tests use SDK 58's asynchronous renderRouter and real route files.
- Illustrative Unsplash photos are downloaded locally, credited in the public footer and never presented as real providers: [studio](https://images.unsplash.com/photo-1560066984-138dadb4c035), [movement](https://images.unsplash.com/photo-1518611012118-696072aa579a), [learning](https://images.unsplash.com/photo-1497633762265-9d179a990aa6), [pets](https://images.unsplash.com/photo-1548199973-03cce0bbc87b). [License](https://unsplash.com/license). Sample providers Forma Studio, Motion House, Luma Learning and Paws & Company, all staff, appointments and December dates are fictional UI fixtures.

## Stage 0.0 compatibility decisions (2026-11-30)

- D10: Pin Node **24.22.3 LTS** and bundled npm **11.19.1** in engines, packageManager, `.node-version` and `.nvmrc`. The [official release index](https://nodejs.org/dist/index.json) identifies this as a Krypton LTS release; [Node release policy](https://nodejs.org/en/about/previous-releases) supports the 24 line. Local verification uses the official portable Windows archive checked against its SHA256 manifest, without replacing system Node.
- D11: Expo **58.1.0**, Expo Router **58.0.33**, React Native **0.88.1** and React **19.3.0**, matching `expo-template-default@58.0.36` metadata and [SDK 58 documentation](https://docs.expo.dev/versions/v58.0.0/). Use SDK-compatible dependencies and official `expo install --check`/doctor gates. [Expo monorepo guidance](https://docs.expo.dev/guides/monorepos/) supports npm workspaces and automatic Metro configuration; no legacy resolver overrides. Optional native UI/animation dependencies are deferred.
- D12: Next.js **16.4.6** App Router; React/React DOM **19.3.0** shared with Expo. [Next installation](https://nextjs.org/docs/app/getting-started/installation) and published package peer/engine metadata support this combination. Explicit `transpilePackages` for the four source-only workspace packages. No external font downloads or backend requests in the build.
- D13: TypeScript **6.0.3**, matching Expo's template rather than independently selecting TypeScript 7. Vitest **5.1.2**, Zod **4.6.7**, Tailwind/PostCSS **4.3.5**, typescript-eslint **8.74.0**, exact direct pins and one npm lockfile. Registry metadata checked for stable versions and engine/peer compatibility; the lockfile pins transitive resolution.
- D14: ESLint **9.39.5** is deprecated upstream but is the compatible major supported by the current Expo/Next ESLint configs' React/import/JSX accessibility plugins. Their published peers exclude ESLint 10. Keep this development-only dependency explicit, report the warning, and revisit when upstream plugins support 10; do not force incompatible peers or suppress checks.
- No change to product scope, business model or backend architecture. These choices apply to local tooling only; real device, provider and release gates remain separate.
- Dependency audit: `npm audit --json` reports three moderate findings in the `expo -> @expo/fingerprint -> minimatch` chain for [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), zero high/critical. This concerns local build glob processing; no user-supplied globs or remote service are present in Stage 0.0. npm proposes an incompatible downgrade to Expo 52 rather than a compatible patch. Do not run forced audit fix or override the transitive major blindly; recheck upstream remediation before future distribution.
- GitHub Actions uses checked official stable release tags `actions/checkout@v7.0.1` and `actions/setup-node@v7.1.0` ([checkout release](https://github.com/actions/checkout/releases/tag/v7.0.1), [setup-node release](https://github.com/actions/setup-node/releases/tag/v7.1.0)). Workflow is CI only, with read-only repository permissions, no secrets or deployment.
