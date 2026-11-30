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
