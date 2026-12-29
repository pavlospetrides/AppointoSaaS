import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir:'./tests/e2e', timeout:60000, fullyParallel:false, workers:1,
  reporter:[['list'],['html',{ open:'never' }]],
  use:{ channel:process.env.PLAYWRIGHT_CHANNEL as 'chrome' | undefined, headless:true, screenshot:'only-on-failure', trace:'retain-on-failure', actionTimeout:15000 },
  projects:[
    { name:'web', testMatch:['workflow-regressions.spec.ts','business-timeline.spec.ts','admin-insights.spec.ts','notifications.spec.ts','web.spec.ts','business-web.spec.ts','customer-booking-web.spec.ts','marketplace.spec.ts','customer-account.spec.ts'], use:{ baseURL:'http://localhost:3000', viewport:{ width:1440,height:1000 } } },
    { name:'mobile-preview', testMatch:['business-timeline.spec.ts','settings-mobile.spec.ts','workspace-mobile.spec.ts','notifications.spec.ts','mobile.spec.ts','business-mobile.spec.ts','customer-booking-mobile.spec.ts','explore-mobile.spec.ts','home.spec.ts','customer-account.spec.ts','assistant-mobile.spec.ts'], use:{ baseURL:'http://localhost:8081', viewport:{ width:390,height:844 }, isMobile:true, hasTouch:true } },
  ],
  webServer:[
    // Rebuild with the fixture environment: NEXT_PUBLIC values can be embedded at build time.
    { command:'npm run build:web && npm run start:web',url:'http://localhost:3000',reuseExistingServer:false,timeout:180000,env:{ NEXT_TELEMETRY_DISABLED:'1',NEXT_PUBLIC_SUPABASE_URL:'',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'' } },
    // Public-repository ubuntu-latest runners have 16 GiB RAM. Bound Metro to
    // 8 GiB old space, leaving headroom for Next, Chromium and the test worker.
    { command:'npm run dev:web --workspace=@rantelio/mobile -- --clear',url:'http://localhost:8081',reuseExistingServer:false,timeout:120000,env:{ CI:'1',NODE_OPTIONS:'--max-old-space-size=8192',EXPO_NO_TELEMETRY:'1',EXPO_NO_METRO_LAZY:'1',EXPO_NO_DOTENV:'1',EXPO_PUBLIC_DATA_MODE:'live',EXPO_PUBLIC_SUPABASE_URL:'https://pdraombytacqqseueuvf.supabase.co',EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_browser_fixture_not_a_credential',EXPO_PUBLIC_SITE_URL:'http://localhost:3000' } },
  ],
});
