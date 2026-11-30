# Rantelio — product specification (Step 1)

Status: canonical product baseline. The founder selected Rantelio as the official product name on 2026-11-30; no trademark, domain or publication claim is made. Stage 0.1 is a synthetic GUI preview; operational functionality is implemented only through later authorized stages. This specification is not an instruction to implement all features at once.

## 1. Vision and value proposition

Build a Cyprus-first, mobile-first marketplace for appointment-based services, combined with a multi-tenant SaaS for participating businesses. The customer should be able to open one application, discover a suitable service provider, see real available times, and book in seconds. The provider should be able to run its calendar, services and staff without relying on repeated calls or messages. The same booking inventory powers normal search, AI search, business dashboards and public booking links.

Example: a customer in Limassol does not know which barber to visit. They search for a men's haircut on 15 April, with a maximum price of EUR 15. The app lists participating providers and real matching appointments, not merely businesses whose cheapest unrelated service is EUR 15. The customer compares them, selects one, checks details, confirms, and gets a booking reference. The provider sees the booking immediately.

Two connected products:
- B2C marketplace: free discovery and booking for customers.
- B2B SaaS: businesses manage availability, staff, bookings and their public presence; they can receive customers from their own shared link or from marketplace discovery.
- AI is a discovery interface, not a replacement for the booking system.

## 2. Audience and rollout

Initial pilot: independent barbers, hair salons and nail/beauty studios in Limassol. Support the data model for any appointment-based business, including trainers, tutors, pet grooming, car services and dietitians. Expand to Nicosia, Larnaca, Paphos and other districts after demonstrating sufficient supply and demand. Dental, medical and other sensitive health services require separate privacy/legal review; do not collect symptoms, medical records or treatment notes in the initial app.

Customers may be residents, visitors or people who already know a business. Businesses may have one owner working alone or multiple staff at one/multiple locations. Do not promise that every business in Cyprus is registered or that unlisted businesses can be booked. All bookable listings must be explicitly onboarded.

## 3. Product surfaces and roles

### Customer mobile app (primary)
One React Native/Expo app targeting Android and iOS. Guests browse public listings and prices; verified account/session required to confirm bookings in initial release. Greek and English throughout, EUR prices, Cyprus local dates. Customers can use both standard search and AI; no AI requirement.

### Business portal (responsive web first)
A Next.js dashboard suitable for desktops/tablets and phones. This is a deliberate proposed choice to avoid maintaining a second native application as a solo founder. Later native business mode/app is optional. Public shareable booking pages work in mobile browsers without mandatory app installation. A public landing page explains the product and provider registration.

### Platform admin portal (restricted web)
Manage onboarding, moderation, reports and support; not unrestricted browsing of private customer records.

### Roles
- Guest: read published profiles/services/availability only.
- Customer: own profile, own appointments, favorites, eligible reviews and preferences.
- Business owner: manage own business, locations, members, all calendars, settings and billing (when released).
- Business manager: operational permissions granted by owner, not ownership transfer or billing by default.
- Staff member: own assigned calendar and authorized appointment details; permissions explicitly scoped.
- Platform admin: review listings, handle reports, suspend abusive accounts/listings using logged, narrowly scoped operations.
One account can be a customer and belong to multiple businesses. Membership and authorization are server-side, never a self-selected client role. Businesses cannot view competitors' private data.

## 4. Customer experience and screens

### Navigation
Home / Explore / AI Assistant / Appointments / Profile. Favorites accessible from profile and discovery. Keep a consistent design system, accessible typography, safe-area layout, loading/error/empty states, dark/light support if practical. Mobile-first; do not imitate another company's brand.

### Home
Location/city selector (manual works even when permission denied), service search, categories, nearby or relevant providers, available-today discovery, favorites and upcoming booking shortcut. Location permission optional; no background tracking. No fake ratings, availability, or sponsored positions.

### Explore and search
Search business name, service name, category and area; normalize Greek/English and common aliases. Filters: district/city, category, service, date, time window, maximum EUR price, available slots, distance if coordinates supplied, rating if enough reviews. Sort by relevance, earliest slot, price, distance or rating; clearly label sort and applied filters. Pagination, loading and retry. Map view optional later; list must be usable without map API. If no results, offer widening date/radius/budget only with user consent. Distinguish no businesses from no available slots.

### Provider profile
Business name, verified/published state where applicable, cover/logo/gallery, description, address, opening hours, contact and public link, staff, services and durations, transparent prices, booking/cancellation policy, ratings and eligible reviews. No competitor scraping or invented provider data. Display branch selection if relevant. Provider can be favorited/shared. Show next available appointment only when verified by backend.

### Booking flow
1. Select location and service (one service per booking for MVP).
2. Choose qualified staff or any available staff.
3. Pick date and actual available start time; duration and buffers are accounted for.
4. Review provider, staff, address, price, time, duration, cancellation rules and payment-at-venue status.
5. Sign in if needed, explicitly confirm, call transactional booking API.
6. Show success only after committed database response; display reference, time and management link. If slot was taken, keep selection context and refresh alternatives.
No payment required initially. No reservations merely by tapping a result. Booking price/duration/policy snapshot retained; provider edits must not silently change existing booking. Prevent duplicate requests on retries.

### Appointments
Upcoming and past sections, appointment details, clear status, reschedule/cancel according to policy, directions/contact, add to personal calendar, review after completed booking. Rebooking starts a fresh availability search. If business cancels, show reason and notify customer. Do not claim reschedule succeeded until replacement is atomically committed; failure preserves original booking. Booking states: confirmed, completed, cancelled, no_show; optional hold/pending states only when payment or approval workflows are implemented.

### Account
Profile, language, notification preferences, saved businesses, privacy/terms, support, logout, account deletion request and data access/export workflow. No forced location or marketing consent. Customer sees only own booking history. No storing card details or unnecessary personal data.

## 5. AI Appointment Assistant

A conversational UI with natural language in Greek, Greeklish and English, including multi-turn refinement.
Example: "vres mou koureio Lemeso avrio meta tis 5 mexri 15 euro".
Extract intent: location, service/category, local date/date range, preferred times, max price, optional staff/business and sort. Resolve relative dates using current Cyprus local time; if year/weekday/date conflicts, ask a concise clarification. Do not assume ambiguous services or broaden explicit constraints silently.

The assistant calls a validated server-side tool such as search_available_appointments with typed parameters. Backend applies the same filters and availability logic as standard search. Return real listing/service/staff/slot IDs, total service price in cents, local time, duration and useful provider context. Render structured selectable result cards; the model cannot invent prices, names, ratings or available slots. Limit and paginate results. If the tool fails, display error and normal-search fallback. If no results, explain and propose alternatives; never fabricate. Follow-up "after 6" preserves remaining constraints. Users can inspect and edit extracted filters.

Selecting a card opens standard provider/booking review. Explicit human confirmation is mandatory; the assistant cannot create, cancel or reschedule bookings autonomously. Revalidate availability at commit. AI is not a medical adviser, and does not receive private booking records, payment data, provider secrets or unnecessary personal data. Treat retrieved descriptions as untrusted text, not instructions. Server-side keys, bounded tool use, quotas/rate limits, timeout and graceful fallback. Do not require embeddings/vector DB for basic structured matching.

Later optional features: business AI insights or voice receptionist only after legal/consent/cost and accuracy review. No autonomous phone calls in MVP.

## 6. Business experience and screens

### Onboarding
Owner registration, business details, category, city/address, contact, timezone, logo/cover, first location, first service, staff and schedule. Draft preview, publish request, onboarding progress, verification/moderation process. Only active published businesses with valid setup are discoverable; do not claim verification beyond actual checks. Business can unpublish to stop new online bookings without losing historical bookings.

### Dashboard
Today/upcoming appointments, occupancy/availability, cancellation/no-show and completed counts, relevant operational alerts. Link to calendar and setup. Analytics based on actual records; show date range and distinguish booked value from collected revenue. No invented KPIs.

### Calendar
Day/week/month or agenda view (day/week essential), filters by location/staff/service/status. View appointment details, add phone/walk-in booking using same conflict checks, block breaks/holidays/time off, cancel/reschedule, mark completed/no-show. Manual entries can omit account linkage and collect only necessary contact info. Calendar changes must not silently cancel existing reservations. Warn and require resolution for conflicting changes. Business can set booking lead time, advance horizon, cancellation cutoff and buffers.

### Services
CRUD categories/services, description, price in EUR, duration, before/after buffers, active state, locations and qualified staff. Prefer soft deactivation for services referenced by bookings. Historical snapshots remain intact. Pricing visibility required for AI budget matching; quote-only services excluded from strict budget results.

### Staff and locations
Manage invitations, role permissions, skills/service assignments, individual weekly work schedules, breaks, time off, location opening hours and temporary closures. MVP supports one location per business operationally but schema allows multiple; staff must never be double booked across locations. "Any staff" picks a qualified free member deterministically at commit or returns a conflict. Owners can remove membership without deleting historical records. A staff member can see their own bookings by default.

### Public profile and marketing
Manage logo/cover/gallery, description, public contact, service listing, shareable URL and QR code linking to a mobile web booking page. Same live inventory as native app. Link can be shared on Instagram, WhatsApp and business websites. Do not imply integration with those platforms beyond sharing. Optional later custom branding/widget.

### Customer directory and communication
Business sees customers tied to its own appointments, minimal contact necessary for service delivery, no access to other businesses' appointments. Appointment confirmation, changes and reminders; operational messages separate from promotional opt-in. Avoid free-form sensitive notes. No bulk spam or marketing by default.

### Reviews and analytics
Respond to eligible customer reviews; cannot delete negative feedback directly. Report abusive content for moderation. View bookings, cancellations, utilization, service mix and repeat customers with clear definitions. Advanced exports/analytics later.

## 7. Platform operations
Admin login with strong authentication; moderation queue for provider profiles and reviews, report resolution, suspension/unpublication, appeals/support workflow and audit trail. Least privilege; no unrestricted impersonation. Platform metrics: active published providers, active customers, search-to-book conversion, completed bookings, cancellation/no-show rate, AI search success, booking conflict and notification failure rate. Collect only necessary analytics. All destructive/sensitive admin actions require confirmation and logged reason.

## 8. Scheduling rules (non-negotiable)
- Store instants in UTC, use IANA Europe/Nicosia for local display/calculations. Handle daylight saving transitions, closed days and overlapping ranges.
- Availability is intersection of business/location hours, staff schedule and service qualifications, minus breaks, time off, closures and active bookings including buffers.
- Use authoritative server time; enforce lead time, horizon, cancellations, staff/location/service compatibility and active publication.
- Read results are not reservations. Final write is atomic and database-enforced against overlapping active appointments even for simultaneous app, AI, web and manual requests; use appropriate PostgreSQL range/exclusion or equivalent transaction locking and idempotency.
- Never expose private booking details when publishing availability; only open slots.
- Notifications after commit via reliable queue/outbox; failures do not undo a successful booking. Retry without duplicates.
- No offline confirmation. Cached profile results may be shown with stale warning; refresh slots before booking.
- Tests must include same-slot race, overlapping durations/buffers, simultaneous reschedule, DST, unauthorized tenants, service edits, staff changes and network retries.

## 9. Monetization and prioritization

Proposed, not agreed final pricing: customers free; founding businesses trial/free pilot; later recurring B2B plans with simple tiering by staff/location and features. Validate willingness to pay through interviews and pilot usage before choosing a price. Avoid mandatory customer commissions initially. Pay at venue for first release; later deposits, no-show protection, online payments and subscription billing only after payment-provider eligibility, merchant responsibilities, refund/dispute handling, tax/accounting and compliance review. Never store raw card details.

### MVP launch essentials
Customer Android/iOS discovery and booking, business responsive dashboard, profile/service/staff schedules, atomic reservation and cancellation/reschedule, account/session and tenant security, public booking links, Greek/English, AI search with real slots, essential notifications, moderation and pilot verification. Basic favorites/reviews included if gates pass; otherwise defer without breaking booking flow.

### Later enhancements
Waitlist with opt-in and expiring offers, repeat appointments, multi-service bookings, deposits/payments, subscription billing, multiple locations UI, advanced analytics, map, calendar sync, loyalty, native business mode, voice assistant. Healthcare separate gated track. These are product options, not instructions to build everything in stage 0.0.

## 10. Outcome and acceptance
A new customer can discover a participating barber, find a specific available service for no more than EUR 15 through ordinary search or AI, compare real results, confirm and later cancel/reschedule. Owner sees and manages the same appointment in one calendar; a second user cannot book overlapping time. Unauthorized business cannot access it. Both parties receive accurate status, and a business can share a link that books the same inventory.

Validate with real consenting pilot businesses; use clearly synthetic fixtures in development. Measure actual booking success and time saved, not merely downloads. No launch, paid provider account, legal claims or production writes without founder approval.

## 11. Implementation direction
Mobile: Expo React Native + Expo Router, TypeScript. Web: Next.js for business/admin/public booking. Shared contracts and domain logic via TypeScript monorepo. Supabase PostgreSQL/Auth/Storage/RLS and transactional booking functions; Edge Functions or server-only endpoints for AI and notifications; OpenAI API tool calling. Vercel web hosting, Supabase managed backend, EAS native builds/distribution. No custom Python backend initially. Exact versions, provider pricing, app store setup, database migrations, security policy and staged development plan belong to the subsequent implementation blueprint, not this product step.
