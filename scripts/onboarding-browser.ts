/**
 * D0.2.1 browser acceptance. --hosted calls the installed onboarding RPCs,
 * including a deliberately lost actual response. The legacy fixture flag
 * reproduces historical hybrid evidence only; it is not installed-RPC proof.
 * Generated links send no email. No traces, videos, passwords or tokens saved.
 */
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {parseEnv} from 'node:util';
import process from 'node:process';
import console from 'node:console';
import pg from 'pg';
import {chromium,expect} from '@playwright/test';
import type {Page,Route} from '@playwright/test';
import {createClient} from '@supabase/supabase-js';
import type {Database,Json,OwnerBusiness,OperationalWorkspace} from '../packages/contracts/src/index.ts';
import {ownerBusinessSchema,operationalWorkspaceSchema,onboardingOperationSchema} from '../packages/contracts/src/index.ts';
import {registrationMetadata} from '../packages/api-client/src/auth.ts';
import {developmentCredentials,validateDatabaseUrl} from './db-cloud.ts';

const hosted=process.argv.slice(2).join(' ')==='--hosted';
if(!hosted&&process.argv.slice(2).join(' ')!=='--generated-links-and-fixture-approved')throw Error('Use --hosted or --generated-links-and-fixture-approved');
const ref='pdraombytacqqseueuvf',origin=process.env.RANTELIO_BROWSER_ORIGIN??'http://localhost:3101';
assert.ok(['http://localhost:3101','http://127.0.0.1:3101'].includes(origin),'Only local review origin permitted');
const supplied=process.env.RANTELIO_DEVELOPMENT_ENV_FILE;
const source=supplied?parseEnv(readFileSync(resolve(supplied),'utf8')):developmentCredentials();
const env={url:source.SUPABASE_DEV_URL??source.SUPABASE_URL,key:source.SUPABASE_DEV_PUBLISHABLE_KEY??source.SUPABASE_PUBLISHABLE_KEY,secret:source.SUPABASE_DEV_SECRET_KEY??source.SUPABASE_SECRET_KEY,database:source.SUPABASE_DEV_DATABASE_URL??source.DATABASE_URL};
assert.equal(env.url,`https://${ref}.supabase.co`);assert.ok(env.key&&env.secret&&env.database,'Pinned server-side development credentials required');
const db=new pg.Client({connectionString:validateDatabaseUrl(env.database,ref),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')},statement_timeout:20000,connectionTimeoutMillis:15000});
const sdk=()=>createClient<Database>(env.url!,env.key!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const admin=createClient<Database>(env.url,env.secret,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const users:{id:string;email:string;password:string;client:ReturnType<typeof sdk>}[]=[],businesses=new Set<string>();
const run=randomBytes(8).toString('hex'),marker=`d021-browser-${run}`,directory=hosted?'docs/evidence/d021-hosted':'docs/evidence/d021-onboarding';
const businessName=`Fictional D021 review ${run}`,slug=`d021-review-${run}`;
const tableNames=['auth.users','auth.sessions','public.profiles','public.businesses','public.business_members','public.locations','public.services','public.staff','public.service_locations','public.staff_locations','public.staff_services','public.location_hours','public.staff_hours','public.closures','public.staff_time_off','public.booking_settings','public.appointments','private.publication_decisions','private.ai_requests','private.ai_settings','supabase_migrations.schema_migrations'];
const checks:string[]=[];let phase='preflight',page:Page|undefined;
const check=(condition:unknown,label:string)=>{assert.ok(condition,label);checks.push(label);console.log(`ok ${checks.length} - ${label}`);};
async function baseline(){const result:Record<string,{count:number;hash:string}>={};for(const table of tableNames){result[table]=(await db.query(`select count(*)::integer count,md5(coalesce(string_agg(to_jsonb(t)::text,'' order by to_jsonb(t)::text),'')) hash from ${table} t`)).rows[0];}return result;}
let initial:Awaited<ReturnType<typeof baseline>>|undefined;
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL as 'chrome'|undefined,headless:true});
const receipts=new Map<string,{fingerprint:string;response:unknown}>();let injectedLoss=false;
function fixtureReadiness(b:OwnerBusiness,w:OperationalWorkspace){
  // Deliberately a UI fixture, not a second authoritative eligibility engine.
  // Actual SQL readiness is verified separately in the rollback-only suite.
  const missing:string[]=[];
  const profileReady=b.description.trim().length>=20&&b.publicContact.phone.length>=6&&!b.slug.startsWith('pending-')&&Boolean(b.location);
  if(!profileReady)missing.push('profile');if(!b.location)missing.push('location');
  if(!w.services.some(s=>s.active))missing.push('services');if(!w.staff.some(s=>s.active))missing.push('staff');
  if(!w.staffServices.length||!w.staffLocations.length||!w.serviceLocations.length)missing.push('assignments');
  if(!w.locationHours.length)missing.push('locationHours');if(!w.staffHours.length)missing.push('staffHours');if(!w.settings)missing.push('settings');
  return {profileReady,configurationReady:missing.length===0,missing};
}
async function snapshot(client:ReturnType<typeof sdk>,business:string){
  const [profile,operations]=await Promise.all([client.rpc('get_owner_business',{business}),client.rpc('get_operational_workspace',{business})]);
  assert.ok(!profile.error&&!operations.error,'Invocation-owned canonical workspace read');
  return {business:ownerBusinessSchema.parse(profile.data),workspace:operationalWorkspaceSchema.parse(operations.data)};
}
async function fixtureRoute(route:Route,account:typeof users[number]){
  try{
    const request=route.request(),url=new URL(request.url());
    const input=request.method()==='POST'?onboardingOperationSchema.parse(request.postDataJSON()):null;
    const business=input?.businessId??url.searchParams.get('businessId');assert.ok(business);
    const row=(await db.query('select created_by,name from public.businesses where id=$1',[business])).rows[0];
    assert.ok(row?.created_by===account.id&&row.name===businessName,'Fixture bridge only touches this invocation business');businesses.add(business);
    if(request.method()==='GET'){
      const saved=await snapshot(account.client,business);
      await route.fulfill({json:{...saved,readiness:fixtureReadiness(saved.business,saved.workspace)},headers:{'Cache-Control':'private, no-store'}});return;
    }
    assert.ok(input&&input.expectedActorId===account.id,'Fixture bridge actor binding');
    const receiptKey=`${input.businessId}:${input.requestId}`,fingerprint=JSON.stringify(input),prior=receipts.get(receiptKey);
    if(prior){await route.fulfill(prior.fingerprint===fingerprint?{json:prior.response}:{status:409,json:{error:'IDEMPOTENCY_CONFLICT'}});return;}
    let response:unknown;let failure=false;
    if(input.action==='service'){
      const saved=await account.client.rpc('save_operational_service',{business,service:input.id!,definition:input.definition as Json});failure=Boolean(saved.error);response={id:saved.data};
    }else if(input.action==='staff'){
      const saved=await account.client.rpc('save_operational_staff',{business,staff_member:input.id!,definition:input.definition as Json});failure=Boolean(saved.error);response={id:saved.data};
    }else if(input.action==='exception'){
      const saved=await account.client.rpc('save_operational_exception',{business,exception:input.id!,definition:input.definition as Json});failure=Boolean(saved.error);response={id:saved.data};
    }else{
      const saved=await account.client.rpc('save_booking_settings',{business,settings:input.definition as Json});failure=Boolean(saved.error);response={policyVersion:saved.data};
    }
    if(failure){await route.fulfill({status:400,json:{error:'ONBOARDING_VALIDATION'}});return;}
    receipts.set(receiptKey,{fingerprint,response});
    if(input.action==='service'&&!injectedLoss){injectedLoss=true;await route.abort('failed');return;}
    await route.fulfill({json:response,headers:{'Cache-Control':'private, no-store'}});
  }catch{await route.fulfill({status:503,json:{error:'FIXTURE_BRIDGE_FAILED'}}).catch(()=>{});}
}
async function capture(name:string){assert.ok(page);assert.equal(new URL(page.url()).hash,'','Never capture a callback token');await page.screenshot({path:`${directory}/${hosted?name.replace(/-fixture-transport|-fixture-readiness/g,''):name}.png`,fullPage:true});}
const heading=(name:string)=>page!.getByRole('heading',{name,exact:true});
async function step(number:number,name:string){await page!.locator('.onboarding-steps').getByRole('button',{name:`${number}. ${name}`,exact:true}).click();await expect(heading(name)).toBeVisible();}
async function saveChanges(){await page!.locator('.onboarding-body form').getByRole('button',{name:'Save changes',exact:true}).click();await expect(page!.getByRole('status')).toHaveText('Saved');}
async function generatedAccount(intent:'customer'|'professional'){
  const email=`${marker}-${users.length}@rantelio.invalid`,password=randomBytes(24).toString('base64url'),client=sdk();
  const result=await admin.auth.admin.generateLink({type:'signup',email,password,options:{data:registrationMetadata(intent,'Fictional D021 professional','en')}});
  assert.ok(!result.error&&result.data.user?.id&&result.data.properties?.hashed_token,'Generated-link fixture setup');
  const account={id:result.data.user.id,email,password,client};users.push(account);
  assert.ok(!(await admin.auth.admin.updateUserById(account.id,{app_metadata:{rantelio_d021_browser_synthetic:marker}})).error,'Mark only the invocation-owned fixture');
  assert.ok(!result.data.user.email_confirmed_at,'Fixture starts unconfirmed');
  return {account,token:result.data.properties.hashed_token};
}
try{
  await db.connect();initial=await baseline();
  check(initial['private.ai_requests']?.count===51,'Actual baseline retains all 51 AI reservations');
  const ai=(await db.query('select enabled,daily_budget_microeur::text from private.ai_settings where singleton')).rows[0];check(ai?.enabled===false&&ai.daily_budget_microeur==='0','AI remains disabled with budget zero');
  check(Boolean((await db.query("select to_regprocedure('public.save_onboarding_operation(uuid,uuid,uuid,text,uuid,jsonb)') object")).rows[0].object)===hosted,hosted?'Approved onboarding RPC is actually installed':'Proposed onboarding migration is not permanently installed');
  mkdirSync(directory,{recursive:true});
  const {account,token}=await generatedAccount('professional');
  check((await account.client.auth.signInWithPassword({email:account.email,password:account.password})).error?.code==='email_not_confirmed','Unconfirmed synthetic professional cannot sign in');
  const context=await browser.newContext({viewport:{width:1100,height:900}});context.setDefaultTimeout(20000);context.setDefaultNavigationTimeout(60000);page=await context.newPage();
  if(!hosted)await page.route(`${origin}/api/onboarding**`,route=>fixtureRoute(route,account));
  else await page.route(`${origin}/api/onboarding**`,async route=>{
    const request=route.request();if(request.method()==='POST'&&request.postDataJSON().action==='service'&&!injectedLoss){
      const actual=await route.fetch();assert.ok(actual.ok(),'Actual installed save must succeed before simulating a lost HTTP response');injectedLoss=true;await route.abort('failed');
    }else await route.continue();
  });
  phase='professional registration UI';await page.goto(`${origin}/register`);
  await page.getByLabel('Your name',{exact:true}).fill('Fictional D021 professional');await page.getByLabel('Email address',{exact:true}).fill(account.email);
  await page.getByLabel('Password',{exact:true}).fill(account.password);await page.locator('select[name=accountType]').selectOption('professional');
  await capture('01-professional-registration-generated-link');
  // Do not submit signUp: that would attempt email delivery. The approved
  // generated link drives actual verification through the application callback.
  phase='actual professional verification';await page.goto(`${origin}/auth/callback#token_hash=${token}&type=signup`);await page.waitForURL(url=>url.pathname==='/onboarding');
  check(!new URL(page.url()).hash,'Actual web verification removes the token fragment and automatically opens onboarding');
  await page.goto(`${origin}/auth/callback`);await page.waitForURL(url=>url.pathname==='/onboarding');check(true,'Tokenless callback restart resumes the existing verified session without replaying verification');
  assert.ok(!(await account.client.auth.signInWithPassword({email:account.email,password:account.password})).error,'Verified SDK fixture session');
  const access=await account.client.rpc('get_my_access');check(!access.error&&(access.data as {memberships:unknown[]}).memberships.length===0,'Professional intent grants no business membership before explicit draft creation');
  const metadata=(await admin.auth.admin.getUserById(account.id)).data.user?.user_metadata;
  check(metadata?.onboarding_intent==='professional','Professional UX intent survives actual generated-link verification');
  phase='business profile';await expect(heading('Business information')).toBeVisible();
  const categories=await account.client.rpc('list_platform_categories');assert.ok(!categories.error&&Array.isArray(categories.data));
  const options=categories.data as {id:string;slug:string;legacy:boolean}[];const category=options.find(c=>c.slug==='hair-salons')??options.find(c=>!c.legacy);assert.ok(category);
  const categoryChoices=await page.locator('.onboarding-body select[name=categoryId] option').count();check(categoryChoices>=15,'Web onboarding exposes all 15 permanent categories');
  for(const [name,value]of Object.entries({name:businessName,slug,description:'Fictional invocation-owned salon for onboarding review only.',phone:'+357 22000000',email:'fictional@example.invalid',website:'https://example.invalid'}))await page.locator(`.onboarding-body [name="${name}"]`).fill(value);
  await page.locator('.onboarding-body select[name=categoryId]').selectOption(category.id);await capture('02-step1-business-information-fixture-transport');
  await page.locator('.onboarding-actions').getByRole('button',{name:'Save & continue',exact:true}).click();await expect(heading('Business location')).toBeVisible();
  const owned=(await db.query('select id from public.businesses where created_by=$1 and name=$2',[account.id,businessName])).rows;
  check(owned.length===1,'Actual secure creation RPC creates one authorized draft');const business=owned[0]!.id as string;businesses.add(business);
  phase='location';for(const [name,value]of Object.entries({city:'Limassol',district:'Limassol',address:'Fictional Review Street 1'}))await page.locator(`.onboarding-body [name="${name}"]`).fill(value);
  await capture('03-step2-location-fixture-transport');await page.locator('.onboarding-actions').getByRole('button',{name:'Save & continue',exact:true}).click();await expect(heading('Services & pricing')).toBeVisible();
  let saved=await snapshot(account.client,business);check(saved.business.location?.address==='Fictional Review Street 1'&&saved.business.location.latitude===null,'Actual profile/location persistence retains supplied address and uninvented coordinates');
  phase='service and lost response';const serviceForm=page.locator('.onboarding-body form');
  for(const [name,value]of Object.entries({name:'Fictional haircut',description:'Invocation-owned review service',price:'35.00',duration:'45',before:'5',after:'10'}))await serviceForm.locator(`[name="${name}"]`).fill(value);
  await serviceForm.locator('select[name=category]').selectOption(category.id);await serviceForm.locator('input[name=locations]').check();
  await capture('04-step3-service-pricing-fixture-transport');await serviceForm.getByRole('button',{name:'Save changes',exact:true}).click();
  const pendingPanel=page.locator('.onboarding-shell section[role=alert]');await expect(pendingPanel).toContainText('uncertain result');await capture('05-lost-response-retry-fixture-transport');
  await pendingPanel.getByRole('button',{name:'Retry',exact:true}).click();await expect(page.locator('.onboarding-shell [role=status]')).toHaveText('Saved');
  saved=await snapshot(account.client,business);check(injectedLoss&&saved.workspace.services.length===1,hosted?'Actual installed receipt recovers a lost HTTP response without duplicate service creation':'Fixture lost-response retry reconciles one actual hosted service without duplication');
  const offer=saved.workspace.services[0]!;check(offer.price_cents===3500&&offer.duration_minutes===45&&offer.buffer_before_minutes===5&&offer.buffer_after_minutes===10,'Canonical hosted service retains integer EUR cents, duration and both buffers');
  phase='solo staff';await step(4,'Your team');await page.getByRole('button',{name:'I work alone',exact:true}).click();
  const staffForm=page.locator('.onboarding-body form');await staffForm.locator('[name=name]').fill('Fictional review professional');await staffForm.locator('select[name=user]').selectOption(account.id);await staffForm.locator('input[name=locations]').check();await staffForm.locator('input[name=services]').check();await saveChanges();
  saved=await snapshot(account.client,business);check(saved.workspace.staff.length===1&&saved.workspace.staff[0]!.user_id===account.id&&saved.workspace.staffServices.length===1,'Solo owner explicitly becomes a qualified bookable profile through canonical staff persistence');await capture('06-step4-solo-team-fixture-transport');
  phase='save exit and login resume';await page.locator('.onboarding-actions').getByRole('button',{name:'Save & exit',exact:true}).click();await page.waitForURL(url=>url.pathname==='/business-hub');
  await page.goto(`${origin}/account`);await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.waitForURL(url=>url.pathname==='/login');
  await page.getByLabel('Email address',{exact:true}).fill(account.email);await page.getByLabel('Password',{exact:true}).fill(account.password);await page.getByRole('button',{name:'Log in',exact:true}).click();await page.waitForURL(url=>url.pathname==='/onboarding'&&url.searchParams.get('businessId')===business);await expect(heading('Opening hours & schedules')).toBeVisible();
  await page.reload();await expect(heading('Opening hours & schedules')).toBeVisible();check(true,'Actual sign-out/login and reload resume the correct authoritative unfinished draft');
  phase='split weekly location hours';let hours=page.locator('.onboarding-body form');const monday=hours.getByRole('group',{name:'Monday',exact:true});await monday.getByLabel('Closed',{exact:true}).uncheck();
  await monday.locator('input:not([type=checkbox])').nth(1).fill('13:00');await monday.getByRole('button',{name:'Add interval: Monday',exact:true}).click();await monday.locator('input:not([type=checkbox])').nth(2).fill('15:00');await monday.locator('input:not([type=checkbox])').nth(3).fill('19:00');
  const copy=hours.getByRole('group',{name:'Copy day to selected days',exact:true});await copy.locator('select').selectOption('1');for(const day of ['Tuesday','Wednesday','Thursday','Friday','Saturday'])await copy.getByLabel(day,{exact:true}).check();await copy.getByRole('button',{name:'Copy day to selected days',exact:true}).click();await saveChanges();
  saved=await snapshot(account.client,business);check(saved.workspace.locationHours.length===12&&!saved.workspace.locationHours.some(h=>h.weekday===0),'Actual location schedules retain six split-shift days and a closed Sunday');
  phase='explicit staff schedule copy';hours=page.locator('.onboarding-body form');await page.getByLabel('Staff working hours',{exact:true}).selectOption(saved.workspace.staff[0]!.id);await hours.getByRole('button',{name:'Copy from: Location opening hours',exact:true}).click();await saveChanges();
  saved=await snapshot(account.client,business);check(saved.workspace.staffHours.length===12,'Explicit location-to-staff copy persists actual individual staff hours');await capture('07-step5-split-shifts-staff-fixture-transport');
  phase='staff time off';await page.locator('.onboarding-body').getByRole('button',{name:'Closures & time off',exact:true}).click();const exception=page.locator('.onboarding-body form');await exception.locator('select[name=target]').selectOption(`staff:${saved.workspace.staff[0]!.id}`);await exception.locator('[name=starts]').fill('2027-01-05T10:00');await exception.locator('[name=ends]').fill('2027-01-05T11:00');await exception.locator('[name=reason]').fill('Fictional invocation-owned time off');await saveChanges();
  saved=await snapshot(account.client,business);check(saved.workspace.timeOff.length===1&&saved.workspace.closures.length===0,'Canonical exception RPC saves staff time off separately from business closure');await capture('08-step5-time-off-fixture-transport');
  phase='booking preferences';await step(6,'Booking preferences');const settings=page.locator('.onboarding-body form');await settings.locator('[name=lead]').fill('120');await settings.locator('[name=horizon]').fill('45');await settings.locator('[name=cutoff]').fill('24');await settings.locator('select[name=step]').selectOption('15');await saveChanges();saved=await snapshot(account.client,business);check(saved.workspace.settings?.lead_minutes===120&&saved.workspace.settings.horizon_days===45,'Canonical hosted booking settings retain explicitly confirmed policy');await capture('09-step6-booking-preferences-fixture-transport');
  phase='review and real publication request';await step(7,'Review & submit');await expect(page.getByText('Booking configuration complete',{exact:true})).toBeVisible();await capture('10-step7-review-fixture-readiness');await page.getByRole('button',{name:'Submit for approval',exact:true}).click();await expect(page.getByRole('status')).toHaveText('Submitted for approval');
  saved=await snapshot(account.client,business);check(saved.business.status==='pending'&&saved.business.verificationState==='unverified','Actual publication request remains pending and unverified');check((await sdk().rpc('get_public_business',{business_slug:slug})).data===null,'Invocation business remains absent from public discovery before moderation');await page.goto(`${origin}/business-hub`);await capture('11-business-hub-fixture-transport');
  phase='business management after submission';await page.getByRole('link',{name:'Services',exact:true}).click();await expect(heading('Services & pricing')).toBeVisible();await page.getByRole('button',{name:'Edit: Fictional haircut',exact:true}).click();await page.locator('.onboarding-body [name=price]').fill('36.50');await saveChanges();saved=await snapshot(account.client,business);check(saved.workspace.services.length===1&&saved.workspace.services[0]!.id===offer.id&&saved.workspace.services[0]!.price_cents===3650,'Owner hub opens receipt-safe service management and updates the same canonical record after submission');
  await step(4,'Your team');await page.getByRole('button',{name:'Edit: Fictional review professional',exact:true}).click();await page.locator('.onboarding-body [name=name]').fill('Fictional updated professional');await saveChanges();saved=await snapshot(account.client,business);check(saved.workspace.staff.length===1&&saved.workspace.staff[0]!.public_name==='Fictional updated professional','Post-onboarding team management edits one existing qualified staff record');await capture('12-owner-service-team-management-fixture-transport');
  phase='Greek dark narrow review';await page.getByRole('button',{name:'Dark',exact:true}).click();await page.getByRole('button',{name:'Language',exact:true}).click();await page.setViewportSize({width:390,height:844});await capture('13-greek-dark-narrow-fixture-transport');check(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'Greek dark onboarding fits the narrow viewport');await page.getByRole('button',{name:'Γλώσσα',exact:true}).click();await page.setViewportSize({width:1100,height:900});
  phase='recovery precedence';const recovery=await admin.auth.admin.generateLink({type:'recovery',email:account.email});assert.ok(!recovery.error&&recovery.data.properties.hashed_token);await page.goto(`${origin}/auth/callback#token_hash=${recovery.data.properties.hashed_token}&type=recovery`);await page.waitForURL(url=>url.pathname==='/auth/update-password');check(true,'Actual recovery callback takes precedence over professional workspace routing');await page.goto(`${origin}/auth/callback`);await page.waitForURL(url=>url.pathname==='/auth/update-password');check(true,'Tokenless recovery callback restart retains the session-bound server recovery proof');
  const newPassword=randomBytes(24).toString('base64url');await page.getByLabel('New password',{exact:true}).fill(newPassword);await page.getByRole('button',{name:'Update password',exact:true}).click();await page.waitForURL(url=>url.pathname==='/login');account.password=newPassword;check(true,'Server-validated recovery updates only the invocation synthetic account and signs it out');
  phase='existing confirmed customer explicit setup';const customer=await generatedAccount('customer');const other=await browser.newContext({viewport:{width:1100,height:900}});const customerPage=await other.newPage();await customerPage.goto(`${origin}/auth/callback#token_hash=${customer.token}&type=signup`);await customerPage.waitForURL(url=>url.pathname==='/account');await customerPage.getByRole('link',{name:'Set up my business',exact:true}).click();await customerPage.waitForURL(url=>url.pathname==='/onboarding');await expect(customerPage.getByRole('heading',{name:'Business information',exact:true})).toBeVisible();check(true,'An already confirmed customer explicitly starts setup without registering again');await other.close();
  writeFileSync(`${directory}/browser-results.json`,JSON.stringify({kind:hosted?'unmocked-installed-rpc-browser-acceptance':'hybrid-generated-link-browser-acceptance',origin,registration:'UI selection + generated-link verification; no real SMTP/signup delivery',fixtureTransport:hosted?'none; actual installed endpoints, with one deliberately dropped successful HTTP response':'/api/onboarding only; in-memory receipts and fixture readiness; canonical operational writes real',checks,persistence:{initialServicePriceCents:3500,editedServicePriceCents:3650,durationMinutes:45,buffersMinutes:[5,10],staff:1,locationIntervals:12,staffIntervals:12,closedWeekdays:['Sunday'],staffTimeOff:1,leadMinutes:120,horizonDays:45,publication:'pending',verification:'unverified'},physicalDevice:false},null,2)+'\n');
  console.log(`D0.2.1 ${hosted?'unmocked installed-RPC':'hybrid'} browser acceptance passed ${checks.length} checks.`);
}catch(error){
  console.error(`D0.2.1 browser acceptance failed during ${phase}: ${error instanceof assert.AssertionError?error.message:'operation failed; sensitive details suppressed'}`);
  if(error instanceof Error)console.error(error.message.split('\n').slice(0,5).join('\n').replace(/https?:\/\/\S+/g,'[local URL]').replace(/[A-Za-z0-9_-]{32,}/g,'[redacted]'));
  if(page)console.error(`Rendered path: ${new URL(page.url()).pathname}`);process.exitCode=1;
}finally{
  await browser.close();
  try{
    for(const user of users){const current=await admin.auth.admin.getUserById(user.id);assert.ok(current.data.user?.app_metadata.rantelio_d021_browser_synthetic===marker&&current.data.user.email===user.email,'Invocation Auth cleanup marker');const owned=(await db.query('select id,name from public.businesses where created_by=$1',[user.id])).rows;for(const row of owned){assert.equal(row.name,businessName);businesses.add(row.id);}}
    for(const business of businesses){const row=(await db.query('select created_by,name from public.businesses where id=$1',[business])).rows[0];assert.ok(row&&users.some(u=>u.id===row.created_by)&&row.name===businessName,'Invocation business cleanup scope');await db.query('delete from public.businesses where id=$1 and created_by=any($2::uuid[])',[business,users.map(u=>u.id)]);}
    await db.query('delete from private.abuse_windows where subject=any($1::text[])',[users.map(u=>u.id)]);
    for(const user of users){await user.client.auth.signOut({scope:'local'});assert.ok(!(await admin.auth.admin.deleteUser(user.id)).error,'Only captured invocation Auth IDs deleted');}
    if(initial){assert.deepEqual(await baseline(),initial,'Pre-existing table/account baselines remain unchanged');console.log(`Preserved ${tableNames.length} pre-existing table baselines; cleaned ${users.length} invocation-only accounts and ${businesses.size} businesses.`);}
  }catch{console.error('Invocation-only cleanup or preservation failed; inspect this invocation before rerunning.');process.exitCode=1;}
  await db.end();
}
