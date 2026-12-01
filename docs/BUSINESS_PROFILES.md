# Business onboarding and public profiles

Stage 0.4 uses the pinned CPU Clinic / rantelio development project. Migration `20261201073550_business_profiles` adds owner profile and location writes, publication decisions, public projections and media lifecycle tracking. Existing owner creation still uses `begin_business_onboarding`.

Owners open `/onboarding` or select a business from `/dashboard`. The profile editor saves incomplete drafts, manages the first location in Europe/Nicosia, and offers an authenticated preview. The schema retains support for multiple locations. Owners submit a completed draft for review. Pending and suspended businesses are locked. An owner may unpublish a published listing and return it to draft for editing. Images are editable while the profile is a draft.

The private `decide_business_publication` function is restricted to the trusted database operator and records an actor and reason for each decision. Approval requires a valid pending profile, approves the attached media, and leaves verification state alone. The guarded seed publishes the fictional Cedar Studio through this path. Its slug is `fictional-cedar-studio`.

The public category, catalogue and slug RPCs return explicit projections validated by the schemas in `packages/contracts/src/business.ts`. Published, active businesses with an active location are eligible. Pagination is bounded and ordered by normalized name and ID. Both Next.js and Expo use the same contract. Public pages show profile and contact information. Search covers business name, city and category. Appointment booking is unavailable.

The `business-media` bucket stays private. Next.js accepts JPEG, PNG and WebP up to 5 MiB. It decodes the pixels, re-encodes the image without metadata, and attaches it through service-only RPCs that recheck the owner's live session and membership. The proxy checks public approval or live ownership for each delivery and sends `private, no-store`. Upload reservations and superseded objects use a private cleanup queue. Run `npm run db:media:cleanup` to process eligible paths in the pinned synthetic development project.

Configure the publishable development URL and key using each app's `.env.example`. Add the development secret to the ignored web environment only. Set Expo's `EXPO_PUBLIC_SITE_URL` to the reachable web app URL for media delivery. Web discovery is at `/explore`; shared profile URLs are `/book/<slug>`. Open `/explore?preview=synthetic` on web or `/?preview=synthetic` in Expo to use the existing synthetic preview.

With current Next.js and Expo servers running on ports 3000 and 8081, use `npm run test:business:cloud` for the hosted API, Storage and browser acceptance suite. The suite creates explicitly synthetic fixtures and cleans its own business and Storage prefixes. See [STATUS.md](STATUS.md) for verification results.
