import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir:'./tests/e2e', timeout:60000, fullyParallel:false, workers:1,
  reporter:[['list'],['html',{ open:'never' }]],
  use:{ channel:process.env.PLAYWRIGHT_CHANNEL as 'chrome' | undefined, headless:true, screenshot:'only-on-failure', trace:'retain-on-failure', actionTimeout:15000 },
  projects:[
    { name:'web', testMatch:['web.spec.ts','business-web.spec.ts'], use:{ baseURL:'http://localhost:3000', viewport:{ width:1440,height:1000 } } },
    { name:'mobile-preview', testMatch:['mobile.spec.ts','business-mobile.spec.ts'], use:{ baseURL:'http://localhost:8081', viewport:{ width:390,height:844 }, isMobile:true, hasTouch:true } },
  ],
  webServer:[
    { command:process.env.CI ? 'npm run start:web' : 'npm run dev:web',url:'http://localhost:3000',reuseExistingServer:!process.env.CI,timeout:120000,env:{ NEXT_TELEMETRY_DISABLED:'1' } },
    { command:'npm run dev:mobile:web',url:'http://localhost:8081',reuseExistingServer:!process.env.CI,timeout:120000,env:{ EXPO_NO_TELEMETRY:'1' } },
  ],
});
