/** Hosted browser acceptance: no traces, screenshots, saved state or token logging. */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import process from 'node:process';
import console from 'node:console';
import assert from 'node:assert/strict';
import pg from 'pg';
import { chromium } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { developmentCredentials,validateDatabaseUrl,assertSyntheticDatabase } from './db-cloud.ts';
const env=developmentCredentials();const ref='pdraombytacqqseueuvf';
if(env.SUPABASE_DEV_URL!==`https://${ref}.supabase.co` || !env.SUPABASE_DEV_SECRET_KEY || !env.SUPABASE_DEV_PUBLISHABLE_KEY || !env.SUPABASE_DEV_DATABASE_URL) throw Error('Pinned development credentials required');
const admin=createClient(env.SUPABASE_DEV_URL,env.SUPABASE_DEV_SECRET_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const db=new pg.Client({connectionString:validateDatabaseUrl(env.SUPABASE_DEV_DATABASE_URL,ref),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')}});
const ids:string[]=[];let phase='setup';let passed=0;const check=(value:unknown,label:string)=>{assert.ok(value,label);console.log(`ok ${++passed} - ${label}`);};
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL as 'chrome' | undefined,headless:true});
try{
  await db.connect();await assertSyntheticDatabase(db);
  const email=`stage03-web-${randomBytes(8).toString('hex')}@rantelio.invalid`;const password=randomBytes(24).toString('base64url');
  const fixture=await admin.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{rantelio_stage_0_3_synthetic:true},user_metadata:{display_name:'Fictional browser customer',platform_admin:true}});
  assert.ok(fixture.data.user && !fixture.error);ids.push(fixture.data.user.id);
  if(process.argv[2] !== '--mobile-only') {
  const context=await browser.newContext();context.setDefaultTimeout(15000);context.setDefaultNavigationTimeout(30000);const page=await context.newPage();
  await page.goto('http://localhost:3000/account');await page.waitForURL(/\/login\?next=/);check(true,'Anonymous account request is server redirected');
  await page.getByLabel('Email address',{exact:true}).fill(email);await page.getByLabel('Password',{exact:true}).fill(password);await page.getByRole('button',{name:'Log in',exact:true}).click();await page.waitForURL('**/account');
  await page.getByText('Fictional browser customer',{exact:true}).waitFor();check(true,'Existing login screen signs into hosted Auth');
  const cookies=await context.cookies();check(cookies.some(c=>c.name.startsWith('sb-') && c.httpOnly && c.sameSite==='Lax'),'Supabase sessions use HttpOnly SameSite cookies');
  check(!await page.evaluate(()=>document.cookie.includes('sb-')),'Browser scripts cannot read session cookies');
  await page.reload();await page.getByText('Fictional browser customer',{exact:true}).waitFor();check(true,'Cookie session survives full browser reload');
  const response=await page.request.get('http://localhost:3000/dashboard/30000000-0000-4000-8000-000000000001');check(response.status()===404,'Unrelated business route denied on server');
  check((await page.request.get('http://localhost:3000/admin')).status()===404,'Forged metadata does not authorize admin route');
  check((await page.request.post('http://localhost:3000/auth/actions',{headers:{Origin:'https://evil.invalid'},data:{action:'logout'}})).status()===403,'Cross-origin authentication mutation rejected');
  check((await page.request.post('http://localhost:3000/auth/actions',{headers:{Origin:'http://localhost:3000'},data:{action:'updatePassword',password:'An-unapproved-change-123'}})).status()===403,'Password recovery requires server-validated recovery proof');
  await page.getByRole('link',{name:'Start your business account',exact:true}).click();await page.getByLabel('Business name',{exact:true}).fill('Fictional Stage03 Browser Tenant');await page.getByRole('button',{name:'Create business draft',exact:true}).click();await page.waitForURL(/\/dashboard\/[a-f0-9-]{36}$/);check(true,'Owner onboarding entry creates an authorized draft');
  await page.goto('http://localhost:3000/account');await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.waitForURL('**/login');
  await page.goto('http://localhost:3000/account');await page.waitForURL(/\/login\?next=/);check(true,'Logout removes protected account access');
  await context.close();console.log(`Hosted web acceptance: ${passed} assertions passed.`);
  }
  const mobileContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});mobileContext.setDefaultTimeout(20000);mobileContext.setDefaultNavigationTimeout(30000);
  const mobile=await mobileContext.newPage();const requestStatuses:string[]=[];mobile.on('response',response=>{const target=new URL(response.url());if(target.hostname==='pdraombytacqqseueuvf.supabase.co')requestStatuses.push(`${target.pathname} ${response.status()}`);});await mobile.goto('http://localhost:8081/account');await mobile.waitForURL('**/login');check(true,'Expo protected account route redirects anonymous session');
  phase='expo-email';await mobile.getByRole('textbox',{name:'Email address',exact:true}).fill(email);phase='expo-password';await mobile.getByLabel('Password',{exact:true}).fill(password);phase='expo-submit';await mobile.getByRole('button',{name:'Log in',exact:true}).click();phase='expo-account-navigation';await mobile.waitForURL('**/account').catch(async()=>{console.log({route:new URL(mobile.url()).pathname,requestStatuses,networkMessage:await mobile.getByText('Unable to complete the request. Check your connection and try again.',{exact:true}).isVisible(),invalidMessage:await mobile.getByText('Check your credentials and email verification, then try again.',{exact:true}).isVisible()});throw Error('Expo login navigation failed');});
  await mobile.getByText('Fictional browser customer',{exact:true}).waitFor();check(true,'Expo authentication screen uses actual hosted password login');
  await mobile.reload();await mobile.getByText('Fictional browser customer',{exact:true}).waitFor();check(true,'Expo browser adapter restores session on full reload');
  await mobile.getByRole('button',{name:'Sign out',exact:true}).click();await mobile.waitForURL('**/login');check(true,'Expo logout clears account access');await mobileContext.close();
  console.log(`Hosted web and Expo-browser acceptance: ${passed} assertions passed. Native device Keychain is a separate check.`);
}catch(error){console.error(error instanceof assert.AssertionError ? `Hosted web assertion failed: ${error.message}`:`Hosted application acceptance failed during ${phase}; credentials and provider response suppressed.`);process.exitCode=1;}
finally{
  await browser.close();try{await db.query("delete from public.businesses where created_by=any($1::uuid[]) and slug='pending-'||id::text and name like 'Fictional Stage03 %'",[ids]);for(const id of ids){const u=await admin.auth.admin.getUserById(id);assert.ok(u.data.user?.app_metadata.rantelio_stage_0_3_synthetic===true);assert.ok(!(await admin.auth.admin.deleteUser(id)).error);}console.log(`Cleaned ${ids.length} browser fixture accounts.`);}catch{console.error('Scoped browser-fixture cleanup failed.');process.exitCode=1;}await db.end();
}
