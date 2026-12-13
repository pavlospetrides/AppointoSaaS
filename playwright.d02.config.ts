import {defineConfig} from '@playwright/test';
import home from './playwright.home.config';
export default defineConfig({...home,outputDir:'.tools/d02-browser-results',use:{...home.use,channel:'chrome',trace:'off'},projects:[{name:'mobile-preview',testMatch:['explore-mobile.spec.ts','home.spec.ts','business-mobile.spec.ts','customer-booking-mobile.spec.ts','mobile.spec.ts']}]});
