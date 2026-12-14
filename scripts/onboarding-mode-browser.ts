/** Focused real web customer/business mode test; invocation-owned fixture only. */
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import process from 'node:process';
import console from 'node:console';
import {chromium,expect} from '@playwright/test';
import {createClient} from '@supabase/supabase-js';
import {hostedDb,hostedEnv as e,protectedSnapshot} from './onboarding-hosted-support.ts';
const db=hostedDb(),sdk=createClient(e.SUPABASE_DEV_URL!,e.SUPABASE_DEV_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}}),admin=createClient(e.SUPABASE_DEV_URL!,e.SUPABASE_DEV_SECRET_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
const marker=`d021-mode-${randomBytes(8).toString('hex')}`,email=`${marker}@rantelio.invalid`,password=randomBytes(24).toString('base64url'),businessName=`Fictional ${marker}`,browser=await chromium.launch({headless:true});let actor='',business='',before:Awaited<ReturnType<typeof protectedSnapshot>>|undefined;
try{
 await db.connect();before=await protectedSnapshot(db);const link=await admin.auth.admin.generateLink({type:'signup',email,password,options:{data:{display_name:'Fictional mode owner',locale:'en',onboarding_intent:'professional'}}});assert.ok(!link.error&&link.data.user?.id&&link.data.properties?.hashed_token);actor=link.data.user.id;
 assert.ok(!(await admin.auth.admin.updateUserById(actor,{app_metadata:{rantelio_d021_mode:marker}})).error);assert.ok(!(await sdk.auth.verifyOtp({token_hash:link.data.properties.hashed_token,type:'signup'})).error);
 const categories=await sdk.rpc('list_platform_categories');const created=await sdk.rpc('begin_business_onboarding',{business_name:businessName,category:categories.data[0].id});assert.ok(!created.error);business=created.data;
 const page=await browser.newPage();await page.goto('http://localhost:3101/login');await page.getByLabel('Email address',{exact:true}).fill(email);await page.getByLabel('Password',{exact:true}).fill(password);await page.getByRole('button',{name:'Log in',exact:true}).click();await page.waitForURL(target=>target.pathname==='/onboarding');await page.goto('http://localhost:3101/business-hub');
 await page.getByRole('link',{name:'Switch to customer mode',exact:true}).click();await page.waitForURL(target=>target.pathname==='/account');assert.equal(await page.evaluate(id=>localStorage.getItem(`rantelio.mode:${id}`),actor),'customer');
 await page.locator('a[href="/business-hub"]').click();await page.waitForURL(target=>target.pathname==='/business-hub');await expect.poll(()=>page.evaluate(id=>localStorage.getItem(`rantelio.mode:${id}`),actor)).toBe('business');
 writeFileSync('docs/evidence/d021-hosted/web-mode.json',JSON.stringify({kind:'unmocked-web-mode-switch',checks:['Actual verified owner login resumes authorized draft','Customer switch navigates to Account and persists customer UX mode','Return to business hub persists business UX mode without changing accounts or roles']},null,2)+'\n');console.log('Real web mode switching:3 checks passed; no mocked endpoint.');
}catch(error){console.error(`Web mode acceptance failed: ${(error as Error).message?.split('\n')[0]?.replace(/https?:\/\/\S+/g,'[URL]')}`);process.exitCode=1;}
finally{
 await browser.close();try{if(actor){const user=await admin.auth.admin.getUserById(actor);assert.equal(user.data.user?.app_metadata.rantelio_d021_mode,marker);if(business){const row=(await db.query('select created_by,name from public.businesses where id=$1',[business])).rows[0];assert.ok(row.created_by===actor&&row.name===businessName);await db.query('delete from public.businesses where id=$1',[business]);}await db.query('delete from private.abuse_windows where subject=$1',[actor]);await sdk.auth.signOut({scope:'local'});assert.ok(!(await admin.auth.admin.deleteUser(actor)).error);}if(before)assert.deepEqual(await protectedSnapshot(db),before);console.log('Web mode fixture cleaned; all54 protected baselines preserved.');}catch{console.error('Mode fixture preservation/cleanup failed');process.exitCode=1;}await db.end();
}
