import {defineConfig} from '@playwright/test';
import home from './playwright.home.config';
export default defineConfig({...home,use:{...home.use,trace:'off'},projects:[{name:'profile-preview',testMatch:['business-profile.spec.ts','booking-calendar.spec.ts','customer-booking-mobile.spec.ts']}]});
