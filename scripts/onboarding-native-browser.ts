/** Expo-browser hosted Auth/profile acceptance; only new readiness is a fixture.
 * No physical-device, SMTP or permanently installed migration claim. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {parseEnv} from 'node:util';
import {randomBytes} from 'node:crypto';
import process from 'node:process';
import console from 'node:console';
import pg from 'pg';
import {chromium,expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import {createClient} from '@supabase/supabase-js';
import {validateDatabaseUrl} from './db-cloud.ts';
if(process.argv.slice(2).join(' ')!=='--generated-links-and-fixture-approved')throw Error('Explicit generated-link/fixture acceptance flag required');
const values=parseEnv(readFileSync(process.env.RANTELIO_DEVELOPMENT_ENV_FILE??'.env.local','utf8'));
const ref='pdraombytacqqseueuvf',url=values.SUPABASE_DEV_URL??values.SUPABASE_URL,key=values.SUPABASE_DEV_PUBLISHABLE_KEY??values.SUPABASE_PUBLISHABLE_KEY,secret=values.SUPABASE_DEV_SECRET_KEY??values.SUPABASE_SECRET_KEY,database=values.SUPABASE_DEV_DATABASE_URL??values.DATABASE_URL;
assert.equal(url,`https://${ref}.supabase.co`);assert.ok(key&&secret&&database);
const db=new pg.Client({connectionString:validateDatabaseUrl(database,ref),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')}});
const admin=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}}),sdk=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const marker=`d021-native-${randomBytes(8).toString('hex')}`,email=`${marker}@rantelio.invalid`,password=randomBytes(24).toString('base64url'),businessName=`Fictional ${marker}`,origin='http://localhost:8083',directory='docs/evidence/d021-onboarding';
const tables=['auth.users','auth.sessions','public.profiles','public.businesses','public.business_members','public.locations','public.services','public.staff','public.location_hours','public.staff_hours','public.booking_settings','private.ai_requests','private.ai_settings','supabase_migrations.schema_migrations'];
async function baseline(){const result:Record<string,string>={};for(const table of tables)result[table]=(await db.query(`select md5(coalesce(string_agg(to_jsonb(t)::text,'' order by to_jsonb(t)::text),'')) as hash from ${table} t`)).rows[0].hash;return result;}
const browser=await chromium.launch({headless:true});let userId='',business='',phase='setup',before:Awaited<ReturnType<typeof baseline>>|undefined,lastPage:Page|undefined;const checks:string[]=[];
const check=(condition:unknown,label:string)=>{assert.ok(condition,label);checks.push(label);console.log(`ok ${checks.length} - ${label}`);};
try{
 await db.connect();before=await baseline();check((await db.query('select count(*)::integer n from private.ai_requests')).rows[0].n===51,'Actual native-browser preflight preserves 51 AI reservations');
 const generated=await admin.auth.admin.generateLink({type:'signup',email,password,options:{data:{display_name:'Fictional native professional',locale:'en',onboarding_intent:'professional'}}});assert.ok(!generated.error&&generated.data.user?.id&&generated.data.properties?.hashed_token);userId=generated.data.user.id;
 assert.ok(!(await admin.auth.admin.updateUserById(userId,{app_metadata:{rantelio_d021_native_synthetic:marker}})).error);
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});context.setDefaultTimeout(20000);context.setDefaultNavigationTimeout(60000);const page=await context.newPage();lastPage=page;
 await page.route(`${url}/rest/v1/rpc/get_onboarding_readiness`,async route=>{
  const body=route.request().postDataJSON();const row=(await db.query('select created_by from public.businesses where id=$1',[body.business])).rows[0];assert.equal(row?.created_by,userId);
  await route.fulfill({json:{profileReady:false,configurationReady:false,missing:['services','staff','assignments','locationHours','staffHours','settings']}});
 });
 phase='verification';await page.goto(`${origin}/auth/callback#token_hash=${generated.data.properties.hashed_token}&type=signup`);await page.waitForURL(target=>target.pathname==='/onboarding');await expect(page.getByText('Step 1 of 7',{exact:true})).toBeVisible();check(!new URL(page.url()).hash,'Actual Expo verification strips its token and enters professional setup');
 assert.ok(!(await sdk.auth.signInWithPassword({email,password})).error);const categories=await sdk.rpc('list_platform_categories');assert.ok(!categories.error&&Array.isArray(categories.data));check(categories.data.length===15,'Actual Expo taxonomy has all 15 categories');
 await page.getByLabel('Business name',{exact:true}).fill(businessName);await page.getByRole('button',{name:'Set up my business',exact:true}).click();await page.waitForURL(target=>Boolean(target.searchParams.get('businessId')));business=new URL(page.url()).searchParams.get('businessId')!;await expect(page.getByLabel('Business link name',{exact:true})).toBeVisible();
 phase='profile';await page.getByLabel('Business link name',{exact:true}).fill(marker);await page.getByLabel('Description',{exact:true}).fill('Fictional invocation-owned native profile acceptance.');await page.getByLabel('Public phone',{exact:true}).fill('+357 22000000');await page.getByRole('button',{name:'Save & continue',exact:true}).click();await expect(page.getByText('Step 2 of 7',{exact:true})).toBeVisible();
 phase='location';for(const [label,value]of Object.entries({City:'Limassol',District:'Limassol',Address:'Fictional Native Street 1'}))await page.getByLabel(label,{exact:true}).fill(value);await page.getByRole('button',{name:'Save & continue',exact:true}).click();await expect(page.getByText('Step 3 of 7',{exact:true})).toBeVisible();
 const profile=await sdk.rpc('get_owner_business',{business});check(!profile.error&&profile.data.location.address==='Fictional Native Street 1'&&profile.data.location.latitude===null,'Expo saves actual profile/location through canonical hosted RPCs without invented coordinates');
 mkdirSync(directory,{recursive:true});await page.screenshot({path:`${directory}/14-expo-web-step3-fixture-readiness.png`,fullPage:true});
 phase='restart';await page.reload();await expect(page.getByText('Step 3 of 7',{exact:true})).toBeVisible();check(true,'Expo browser reload restores the saved authoritative draft and current incomplete step');
 await page.goto(`${origin}/business-hub`);await expect(page.getByRole('link',{name:'Continue business setup',exact:true})).toBeVisible();await expect(page.getByText('Publication status: draft',{exact:true})).toBeVisible();await page.screenshot({path:`${directory}/15-expo-web-business-hub-fixture-readiness.png`,fullPage:true});check(true,'Actual Expo authorized business hub exposes saved draft status, setup and management actions');
 phase='signout/login';await page.goto(`${origin}/account`);await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.waitForURL(target=>target.pathname==='/login');await page.getByLabel('Email address',{exact:true}).fill(email);await page.getByLabel('Password',{exact:true}).fill(password);await page.getByRole('button',{name:'Log in',exact:true}).click();await page.waitForURL(target=>target.pathname==='/onboarding'&&target.searchParams.get('businessId')===business);await expect(page.getByText('Step 3 of 7',{exact:true})).toBeVisible();check(true,'Actual Expo later login resumes the correct owner draft instead of customer Account');
 writeFileSync(`${directory}/native-browser-results.json`,JSON.stringify({kind:'expo-browser-hosted-auth-profile',physicalDevice:false,mocked:['get_onboarding_readiness only'],hosted:['generated-link verification','password login','get_my_access','canonical taxonomy','begin_business_onboarding','save_business_profile','get_owner_business','get_operational_workspace'],checks},null,2)+'\n');
 console.log(`Expo-browser acceptance passed ${checks.length} checks. Only readiness is a fixture; native physical devices are untested.`);
}catch(error){console.error(`Expo-browser acceptance failed during ${phase}`);if(error instanceof Error)console.error(error.message.split('\n').slice(0,5).join('\n').replace(/https?:\/\/\S+/g,'[local URL]').replace(/[A-Za-z0-9_-]{32,}/g,'[redacted]'));if(lastPage)console.error((await lastPage.locator('body').innerText()).slice(0,1200).replace(/https?:\/\/\S+/g,'[local URL]').replace(/[A-Za-z0-9_-]{32,}/g,'[redacted]'));process.exitCode=1;}
finally{
 await browser.close();try{
  if(userId){const own=await admin.auth.admin.getUserById(userId);assert.equal(own.data.user?.app_metadata.rantelio_d021_native_synthetic,marker);assert.equal(own.data.user.email,email);
   const owned=(await db.query('select id,name from public.businesses where created_by=$1',[userId])).rows;for(const row of owned){assert.equal(row.name,businessName);await db.query('delete from public.businesses where id=$1 and created_by=$2',[row.id,userId]);}
   await db.query('delete from private.abuse_windows where subject=$1',[userId]);await sdk.auth.signOut({scope:'local'});assert.ok(!(await admin.auth.admin.deleteUser(userId)).error);
  }if(before)assert.deepEqual(await baseline(),before);console.log('Native-browser invocation-only cleanup and existing table preservation passed.');
 }catch{console.error('Native-browser cleanup/preservation failed; inspect invocation before rerunning.');process.exitCode=1;}await db.end();
}
