# AI appointment assistant — server contract

Goal: convert user intent into trustworthy structured marketplace search; not autonomous booking. Implement at stages 1.2–1.3, after conventional search and booking work.

## API
POST ai-search (Supabase Edge Function), authenticated customer/session required for AI to control abuse; standard guest search remains free without login. Verify JWT using current Supabase docs; derive actor server-side. Input: message (max 1000 characters), previous validated filter state, locale (el/en), optional conversation ID. Do not accept client-supplied roles, tool definitions, system prompts or raw unrestricted history. Keep short bounded conversation state in client memory; minimize retention and redact logs. Current time comes from server; timezone Europe/Nicosia. Model configured by environment and chosen using test cost/quality; no hardcoded dependency on a particular model name.

One read-only strict function: search_available_appointments. Schema uses explicit nullable fields for optional values, no extra properties, validated again by server (Zod or equivalent). Filters: city/district, category/service alias or ID, dateFrom/dateTo (local YYYY-MM-DD), timeFrom/timeTo local HH:mm, maxPriceCents integer, optional business/staff, sort and cursor. Bound range, page size and price; enforce supported enums and actual IDs. If no date, ask when or offer today only if user agrees. Resolve relative dates from server time, check explicit dates against stated weekday; never silently roll an impossible date forward. Preserve previous filters unless updated by user. No exact location required; manual district works. Any sorting or widening explicitly stated.

Result envelope: requestId, status (results|clarification|no_results|unavailable), appliedFilters, message, offers[], nextCursor. Offer includes businessId, slug/name, locationId, serviceId/name, staffId/publicName, startsAt/endsAt UTC, local time, priceCents, durationMinutes, published rating/count only if real. UI renders exact server tool output, not model-generated cards or IDs. Model prose must not be used as data. Return bounded offers and deterministic sort; no personal appointment information. The function can search public inventory only; no booking tool, arbitrary SQL, URL retrieval, admin tools or private records.

## Flow
1. Auth, validation, per-user/IP abuse limits; check feature flag, quotas and timeout.
2. Model parses Greek, Greeklish or English and determines if clarification needed. Strict function calling; validate arguments and preserve explicit user constraints. Call existing search RPC with bounded query.
3. Return server-generated structured cards; optional natural-language explanation derived from status/count/filters. Enforce max 2 tool calls and hard timeout; handle empty results without invented suggestions. Avoid untrusted descriptions as instructions. No raw model output in UI without safe escaping.
4. Clicking offer opens standard booking review. User confirms explicitly, backend recalculates and commits through normal booking RPC. Stale/price change conflict shown with alternatives.
5. On provider failure, rate limit, invalid output or missing key, show localized retry and ordinary-search fallback; no fake slots or automatic broaden.
 
## Security and cost
OpenAI key only Edge secret; no keys in Expo, web browser or git. Do not send customer contact, medical info, account secrets, private calendars or internal IDs not required for search. Treat user input and provider descriptions as untrusted. Never log full prompts by default. Per-user quota and global budget circuit breaker with bounded output tokens, request limits, sanitized request IDs and latency/usage counters. Configure retention and provider data-processing terms before pilot. No vector database needed. Feature flag defaults off until credentials and tests verified. Mock LLM only in explicit automated tests, never production fallback.

## Evaluation
Fixtures for English/Greek/Greeklish, relative dates and weekday mismatch, 15 EUR strict service budget, unavailable provider, after-6 follow-up, invalid schema, prompt injection, irrelevant requests, model timeout, rate limit, empty result and stale selected offer. Assert exact IDs/prices/slots equal search RPC result. Test actual booking cannot be invoked by AI. Live model test opt-in with budget and synthetic data; report if skipped.
