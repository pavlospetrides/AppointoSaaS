import {defineConfig} from '@playwright/test';

// Reuse a locally started Expo server. No web deployment or hosted test mutations.
export default defineConfig({
  testDir:'./tests/e2e',fullyParallel:false,workers:1,timeout:60000,
  expect:{timeout:15000},reporter:'list',
  use:{baseURL:process.env.HOME_PREVIEW_URL??'http://localhost:8082',headless:true,viewport:{width:390,height:844},isMobile:true,hasTouch:true,screenshot:'only-on-failure',trace:'retain-on-failure'},
  projects:[{name:'mobile-preview',testMatch:['home.spec.ts','mobile.spec.ts','explore-mobile.spec.ts','customer-booking-mobile.spec.ts','assistant-mobile.spec.ts','notifications.spec.ts','customer-account.spec.ts']}],
});
