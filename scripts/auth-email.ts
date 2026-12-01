/** Run only after founder approval of synthetic, server-generated verification/recovery links. */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import console from 'node:console';
import process from 'node:process';
import { chromium } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import pg from 'pg';
import { developmentCredentials,validateDatabaseUrl,assertSyntheticDatabase } from './db-cloud.ts';
if (process.argv.slice(2).join(' ') !== '--generated-links-approved') throw Error('Founder approval of the generated-link development flow is required.');
const env=developmentCredentials();const ref='pdraombytacqqseueuvf';
if(env.SUPABASE_DEV_URL!==`https://${ref}.supabase.co` || !env.SUPABASE_DEV_SECRET_KEY || !env.SUPABASE_DEV_PUBLISHABLE_KEY || !env.SUPABASE_DEV_DATABASE_URL) throw Error('Pinned development credentials required');
const admin=createClient(env.SUPABASE_DEV_URL,env.SUPABASE_DEV_SECRET_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const sdk=createClient(env.SUPABASE_DEV_URL,env.SUPABASE_DEV_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const db=new pg.Client({connectionString:validateDatabaseUrl(env.SUPABASE_DEV_DATABASE_URL,ref),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')}});
const ids:string[]=[];let phase='setup';let probe:()=>Promise<unknown>=async()=>({phase});let passed=0;const check=(value:unknown,label:string)=>{assert.ok(value,label);console.log(`ok ${++passed} - ${label}`);};
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL as 'chrome' | undefined,headless:true});
try{
  await db.connect();await assertSyntheticDatabase(db);
  const settings=await fetch(`${env.SUPABASE_DEV_URL}/auth/v1/settings`,{headers:{apikey:env.SUPABASE_DEV_PUBLISHABLE_KEY}}).then(r=>r.json());check(settings.mailer_autoconfirm===false,'Email confirmation enabled before development verification');
  for (const port of [3000,8081]) {
  const mobile=port===8081;const origin=`http://localhost:${port}`;
  const email=`stage03-email-${randomBytes(8).toString('hex')}@rantelio.invalid`;const password=randomBytes(24).toString('base64url');
  const generated=await admin.auth.admin.generateLink({type:'signup',email,password,options:{data:{display_name:'Fictional email-flow customer'}}});
  assert.ok(!generated.error && generated.data.user?.id && generated.data.properties?.hashed_token);const id=generated.data.user.id;ids.push(id);
  assert.ok(!(await admin.auth.admin.updateUserById(id,{app_metadata:{rantelio_stage_0_3_synthetic:true}})).error);
  check(!generated.data.user.email_confirmed_at,'Supported Auth signup creates an unverified synthetic account');
  check((await sdk.auth.signInWithPassword({email,password})).error?.code==='email_not_confirmed','Unverified account cannot sign in');
  const context=await browser.newContext(mobile ? {viewport:{width:390,height:844},isMobile:true,hasTouch:true}:{});context.setDefaultTimeout(15000);context.setDefaultNavigationTimeout(30000);const page=await context.newPage();probe=async()=>({phase,path:new URL(page.url()).pathname,invalidCallback:await page.getByText('Check your credentials and email verification, then try again.',{exact:true}).isVisible()});
  const atPlatformPath=(path:string)=>(url:URL)=>url.origin===origin && url.pathname===path;
  const traffic={nextActions:0,passwordUpdates:0,logouts:0,passwordLogins:0};
  // Count routes/methods only: never retain request bodies, tokens or passwords.
  page.on('request',request=>{
    const target=new URL(request.url());
    if(target.origin==='http://localhost:3000' && target.pathname==='/auth/actions') traffic.nextActions++;
    if(target.hostname===`${ref}.supabase.co`){
      if(target.pathname==='/auth/v1/user' && request.method()==='PUT') traffic.passwordUpdates++;
      if(target.pathname==='/auth/v1/logout' && request.method()==='POST') traffic.logouts++;
      if(target.pathname==='/auth/v1/token' && request.method()==='POST' && target.searchParams.get('grant_type')==='password') traffic.passwordLogins++;
    }
  });
  // Fragment transport prevents token hashes reaching the application access log.
  phase=mobile ? 'expo-verification':'web-verification';await page.goto(`${origin}/auth/callback#token_hash=${generated.data.properties.hashed_token}&type=signup`);await page.waitForURL(atPlatformPath('/account'));
  check(!(new URL(page.url()).hash),`${mobile ? 'Expo':'Next'} verification callback removes its token fragment`);
  check(Boolean((await admin.auth.admin.getUserById(id)).data.user?.email_confirmed_at),'Hosted email verification is actually recorded');
  check(!(await sdk.auth.signInWithPassword({email,password})).error,'Verified account signs in using password');
  await sdk.auth.signOut({scope:'local'});
  check((await sdk.auth.verifyOtp({token_hash:generated.data.properties.hashed_token,type:'signup'})).error?.code==='otp_expired','Verification link cannot be reused');
  const recovery=await admin.auth.admin.generateLink({type:'recovery',email});assert.ok(!recovery.error && recovery.data.properties?.hashed_token);
  phase=mobile ? 'expo-recovery':'web-recovery';await page.goto(`${origin}/auth/callback#token_hash=${recovery.data.properties.hashed_token}&type=recovery`);await page.waitForURL(atPlatformPath('/auth/update-password'));check(true,`${mobile ? 'Expo':'Next'} recovery callback reaches password update on its own origin`);
  const updated=randomBytes(24).toString('base64url');await page.getByLabel('New password',{exact:true}).fill(updated);await page.getByRole('button',{name:'Update password',exact:true}).click();await page.waitForURL(atPlatformPath('/login'));
  await page.goto(`${origin}/account`);await page.waitForURL(atPlatformPath('/login'));check(true,`${mobile ? 'Expo':'Next'} recovery completion signs out the recovery session on its own origin`);
  check((await sdk.auth.verifyOtp({token_hash:recovery.data.properties.hashed_token,type:'recovery'})).error?.code==='otp_expired','Recovery link cannot be reused');
  check((await sdk.auth.signInWithPassword({email,password})).error?.code==='invalid_credentials','Old password rejected after real recovery');
  check(!(await sdk.auth.signInWithPassword({email,password:updated})).error,'Recovered password signs in');
  phase=mobile ? 'expo-recovered-login':'web-recovered-login';
  await page.getByLabel('Email address',{exact:true}).fill(email);await page.getByLabel('Password',{exact:true}).fill(updated);await page.getByRole('button',{name:'Log in',exact:true}).click();await page.waitForURL(atPlatformPath('/account'));
  await page.getByText('Fictional email-flow customer',{exact:true}).waitFor();check(true,`${mobile ? 'Expo':'Next'} login form accepts the recovered password on its own origin`);
  if(mobile){
    check(traffic.passwordUpdates>0 && traffic.logouts>0 && traffic.passwordLogins>0,'Expo browser directly performs password update, logout and password login with hosted Auth');
    check(traffic.nextActions===0,'Expo verification and recovery never call the Next authentication handler');
  }
  await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.waitForURL(atPlatformPath('/login'));
  await sdk.auth.signOut({scope:'local'});await context.close();
  }
  const finalSettings=await fetch(`${env.SUPABASE_DEV_URL}/auth/v1/settings`,{headers:{apikey:env.SUPABASE_DEV_PUBLISHABLE_KEY}}).then(r=>r.json());check(finalSettings.mailer_autoconfirm===false,'Email confirmation remains enabled after both flows');
  console.log(`Generated-link email acceptance: ${passed} assertions passed. No email delivery was attempted or claimed by this flow.`);
}catch(error){console.log(await probe().catch(()=>({phase})));console.error(error instanceof assert.AssertionError ? `Email-flow assertion failed: ${error.message}`:'Email-flow acceptance failed; tokens and provider details suppressed.');process.exitCode=1;}
finally{
  await browser.close();await sdk.auth.signOut({scope:'local'}).catch(()=>{});
  try {for(const id of ids){const user=await admin.auth.admin.getUserById(id);assert.ok(user.data.user?.app_metadata.rantelio_stage_0_3_synthetic===true);assert.ok(!(await admin.auth.admin.deleteUser(id)).error);}console.log(`Scoped email-flow fixture cleanup finished: ${ids.length} invocation-owned synthetic accounts.`);}catch{console.error('Email-flow fixture cleanup failed.');process.exitCode=1;}await db.end();
}
