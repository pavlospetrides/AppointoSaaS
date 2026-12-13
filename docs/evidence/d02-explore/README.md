# D0.2 application screenshots

Captured from the running Expo Web application in Chrome at390×844, except the Greek/dark filter screenshot at768×900. These are rendered application screenshots, not mockups. Native iOS/Android device rendering remains unverified.

| Screen | Evidence | Source |
|---|---|---|
| Initial Explore | [initial-live.png](initial-live.png) | Live public taxonomy;15 registered categories. No network interception. |
| Empty Nutritionists | [empty-category-live.png](empty-category-live.png) | Live public taxonomy and canonical marketplace search in Limassol. |
| Initial layout | [initial-network-fixture.png](initial-network-fixture.png) | Explicit network fixture; approved taxonomy snapshot. |
| Permanent grid, lower rows | [permanent-grid-network-fixture.png](permanent-grid-network-fixture.png) | Network fixture, including legacy categories in authoritative order. |
| Active Greek search and suggestions | [active-search-network-fixture.png](active-search-network-fixture.png) | Network fixture; local taxonomy suggestions. |
| Search result with published-cover response | [results-cover-network-fixture.png](results-cover-network-fixture.png) | Fictional business/offer; existing bundled studio photograph served by an intercepted media-proxy response. This is not a real business-owned photograph. |
| Result without cover media | [search-results-network-fixture.png](search-results-network-fixture.png) | Fictional canonical service/offer, neutral photo fallback. |
| Advanced filters | [advanced-filters-network-fixture.png](advanced-filters-network-fixture.png) | Network fixture, separate draft state. |
| Price | [price-selection-network-fixture.png](price-selection-network-fixture.png) | Network fixture; finite€35 maximum. |
| Custom dates | [date-selection-network-fixture.png](date-selection-network-fixture.png) | Network fixture; selected December10–12 range. |
| Preferred time | [price-date-time-network-fixture.png](price-date-time-network-fixture.png) | Network fixture; Morning09:00–12:00 after applying price/date choices to the draft. |
| Empty category | [empty-category-network-fixture.png](empty-category-network-fixture.png) | Network fixture; no businesses invented. |
| No matching appointments | [no-appointments-network-fixture.png](no-appointments-network-fixture.png) | Authoritative-shaped `no_slots` response supplied by network fixture. |
| Greek and dark theme | [greek-dark-network-fixture.png](greek-dark-network-fixture.png) | Greek localization and dark semantic tokens. |
| Greek/dark sheet | [greek-dark-filters-network-fixture.png](greek-dark-filters-network-fixture.png) | Web dialog fallback; keyboard Escape dismissal checked. |

Fixture tests block all other calls to the existing Supabase project. They cannot create bookings or change hosted inventory. The cover-image fixture checks rendering and failure recovery, not ownership or live availability. No new D0.2 screenshot is labeled synthetic; earlier D0.1/D0.1.1 synthetic screenshots remain separate and preserved.
