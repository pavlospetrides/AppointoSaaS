import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import pg from 'pg';
import {createClient} from '@supabase/supabase-js';
import {chromium,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {operationalWorkspaceSchema} from '../packages/contracts/src/operations.ts';
import {publicBusinessSchema} from '../packages/contracts/src/business.ts';
import type {Database} from '../packages/contracts/src/database.types.ts';
import {developmentCredentials,validateDatabaseUrl,assertSyntheticDatabase} from './db-cloud.ts';
const env=developmentCredentials(),ref='pdraombytacqqseueuvf';
if(env.SUPABASE_DEV_URL!==`https://${ref}.supabase.co`)throw Error('Pinned development credentials required');
const connection={connectionString:validateDatabaseUrl(env.SUPABASE_DEV_DATABASE_URL!,ref),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')},statement_timeout:20000,connectionTimeoutMillis:15000};
const db=new pg.Client(connection);
const sdk=()=>createClient<Database>(env.SUPABASE_DEV_URL!,env.SUPABASE_DEV_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const admin=createClient<Database>(env.SUPABASE_DEV_URL!,env.SUPABASE_DEV_SECRET_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
const run=randomBytes(8).toString('hex'),origin='http://localhost:3000',businesses:string[]=[];
const users:{id:string;email:string;password:string;client:ReturnType<typeof sdk>}[]=[];
let phase='preflight',passed=0;const check=(condition:unknown,label:string)=>{assert.ok(condition,label);console.log(`ok ${++passed} - ${label}`);};
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL as 'chrome'|undefined,headless:true});
try{
 await db.connect();await assertSyntheticDatabase(db);
 for(let i=0;i<4;i++){
 const email=`stage05-${run}-${i}@rantelio.invalid`,password=randomBytes(24).toString('base64url');
 const created=await admin.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{rantelio_stage_0_5_synthetic:true},user_metadata:{display_name:`Fictional Stage05 ${i}`}});assert.ok(created.data.user&&!created.error);
 const client=sdk();users.push({id:created.data.user.id,email,password,client});assert.ok(!(await client.auth.signInWithPassword({email,password})).error);
 }
 const [owner,manager,staff,outsider]=users as [typeof users[number],typeof users[number],typeof users[number],typeof users[number]];
 for(const account of [owner,outsider]){const result=await account.client.rpc('begin_business_onboarding',{business_name:`Fictional Stage05 ${run}`,category:'20000000-0000-4000-8000-000000000001'});assert.ok(result.data&&!result.error);businesses.push(result.data);}
 const business=businesses[0]!;
 for(const [account,role]of [[manager,'manager'],[staff,'staff']] as const){const invite=await owner.client.rpc('create_business_invitation',{business,recipient:account.email,requested_role:role});assert.ok(!invite.error);check(!(await account.client.rpc('redeem_business_invitation',{raw_token:(invite.data as {token:string}).token})).error,`Existing invitation membership: ${role}`);}
 const location=(await db.query("insert into public.locations(business_id,address,city,district) values($1,'Fictional operations address','Limassol','Limassol') returning id",[business])).rows[0].id as string;
 const context=await browser.newContext();assert.ok((await context.request.post(`${origin}/auth/actions`,{headers:{Origin:origin},data:{action:'login',email:owner.email,password:owner.password}})).ok());
 phase='dashboard service acceptance';const page=await context.newPage();await page.goto(`${origin}/dashboard/${business}/services`);
 await expect(page.getByRole('heading',{name:'Services',exact:true}).first()).toBeVisible();
 const state=async()=>{const result=await owner.client.rpc('get_operational_workspace',{business});assert.ok(!result.error);return operationalWorkspaceSchema.parse(result.data);};
 const save=()=>page.getByRole('button',{name:'Save changes',exact:true}).click();
 const saved=()=>expect(page.getByRole('status')).toContainText('Changes saved.');
 await page.getByLabel('Name',{exact:true}).fill('Fictional browser service');await page.getByLabel('Price (EUR)',{exact:true}).fill('19.99');await page.getByLabel('Duration (minutes)',{exact:true}).fill('45');await page.getByLabel('Preparation buffer (minutes)',{exact:true}).fill('5');await page.getByLabel('Cleanup buffer (minutes)',{exact:true}).fill('10');await page.getByRole('checkbox',{name:'Fictional operations address, Limassol',exact:true}).check();await save();await saved();
 let workspace=await state();const service=workspace.services[0]!.id;
 check(workspace.services[0]!.price_cents===1999,'Dashboard creates integer-cent service with buffers');
 await page.getByRole('button',{name:'Edit: Fictional browser service',exact:true}).click();await page.getByLabel('Description',{exact:true}).fill('Fictional description edited in real dashboard');await save();await saved();
 check((await state()).services[0]!.description==='Fictional description edited in real dashboard','Dashboard edits service description');
 await page.getByRole('button',{name:'Edit: Fictional browser service',exact:true}).click();await page.getByLabel('Price (EUR)',{exact:true}).fill('1.999');await save();await expect(page.getByRole('main').getByRole('alert')).toContainText('Check the values');check((await state()).services[0]!.price_cents===1999,'Invalid decimal price does not mutate data');
 phase='staff dashboard';await page.goto(`${origin}/dashboard/${business}/staff`);await page.getByLabel('Name',{exact:true}).fill('Fictional dashboard provider');await page.getByRole('checkbox',{name:'Fictional operations address, Limassol',exact:true}).check();await page.getByRole('checkbox',{name:'Fictional browser service',exact:true}).check();await save();await saved();
 workspace=await state();const provider=workspace.staff[0]!.id;check(workspace.staff[0]!.user_id===null,'Dashboard creates provider without authentication account');
 await page.getByRole('button',{name:'Edit: Fictional dashboard provider',exact:true}).click();await page.getByLabel('Link existing business member',{exact:true}).selectOption(owner.id);await save();await saved();check((await state()).staff[0]!.user_id===owner.id,'Owner is also a service provider through authorized linking');
 const linked=await owner.client.rpc('save_operational_staff',{business,staff_member:null!,definition:{publicName:'Fictional linked staff',active:true,locationIds:[location],serviceIds:[service],userId:staff.id}});assert.ok(linked.data&&!linked.error);const linkedStaff=linked.data;
 check(!(await owner.client.rpc('save_operational_staff',{business,staff_member:provider,definition:{publicName:'Fictional dashboard provider',active:true,locationIds:[location],serviceIds:[service],userId:outsider.id}})).data,'Unrelated account linking rejected');
 phase='schedule dashboard';await page.goto(`${origin}/dashboard/${business}/schedules`);
 const monday=()=>page.getByRole('group',{name:'Monday',exact:true});
 await monday().getByRole('checkbox',{name:'Closed',exact:true}).uncheck();await monday().locator('input[placeholder="17:00"]').fill('12:00');await monday().getByRole('button',{name:'Add interval: Monday',exact:true}).click();await monday().locator('input[placeholder="09:00"]').last().fill('13:00');
 const copy=page.getByRole('group',{name:'Copy day to selected days',exact:true});await copy.getByRole('checkbox',{name:'Tuesday',exact:true}).check();await copy.getByRole('button',{name:'Copy day to selected days',exact:true}).click();await save();await saved();
 check((await state()).locationHours.length===4,'Weekly editor saves breaks and copies selected days');
 await page.getByLabel('Staff working hours',{exact:true}).selectOption(provider);await monday().getByRole('checkbox',{name:'Closed',exact:true}).uncheck();await save();await expect(page.getByRole('main').getByRole('alert')).toContainText('Check the values');check((await state()).staffHours.length===0,'Working across a break rejected atomically');
 await monday().locator('input[placeholder="17:00"]').fill('12:00');await save();await saved();check((await state()).staffHours.length===1,'Staff weekly hours persisted');
 check(!(await owner.client.rpc('save_operational_staff',{business,staff_member:provider,definition:{publicName:'Fictional dashboard provider',active:false,locationIds:[location],serviceIds:[service]}})).error,'Provider deactivation preserves stored working hours');
 check(!(await owner.client.rpc('replace_weekly_hours',{business,location,staff_member:null!,intervals:[{weekday:1,start:'10:00',end:'12:00'},{weekday:1,start:'13:00',end:'17:00'},{weekday:2,start:'09:00',end:'12:00'},{weekday:2,start:'13:00',end:'17:00'}]})).error,'Opening hours may change while provider inactive');
 check(Boolean((await owner.client.rpc('save_operational_staff',{business,staff_member:provider,definition:{publicName:'Fictional dashboard provider',active:true,locationIds:[location],serviceIds:[service]}})).error),'Provider reactivation revalidates retained hours');
 await page.reload();await page.getByLabel('Staff working hours',{exact:true}).selectOption(provider);await page.getByRole('button',{name:'Clear week',exact:true}).click();await save();await saved();check((await state()).staffHours.length===0,'Dashboard clears inactive provider hours explicitly');
 check(!(await owner.client.rpc('save_operational_staff',{business,staff_member:provider,definition:{publicName:'Fictional dashboard provider',active:true,locationIds:[location],serviceIds:[service]}})).error,'Provider reactivates after invalid retained hours cleared');
 phase='exceptions dashboard';await page.goto(`${origin}/dashboard/${business}/exceptions`);await page.getByLabel('Starts (Cyprus local time)',{exact:true}).fill('2027-01-15T09:00');await page.getByLabel('Ends (Cyprus local time)',{exact:true}).fill('2027-01-15T10:00');await page.getByLabel('Private reason (optional)',{exact:true}).fill('Private synthetic holiday reason');await save();await saved();
 workspace=await state();check(workspace.closures[0]!.starts_at.startsWith('2027-01-15T07:00'),'Closure dashboard stores UTC winter instant');
 await page.getByLabel('Starts (Cyprus local time)',{exact:true}).fill('2026-03-29T03:30');await page.getByLabel('Ends (Cyprus local time)',{exact:true}).fill('2026-03-29T04:30');await save();await expect(page.getByRole('main').getByRole('alert')).toContainText('Check the values');check((await state()).closures.length===1,'Nonexistent spring timestamp rejected before saving');
 await page.getByLabel('Starts (Cyprus local time)',{exact:true}).fill('2026-10-25T03:30');await page.getByLabel('Ends (Cyprus local time)',{exact:true}).fill('2026-10-25T04:30');await save();await expect(page.getByRole('main').getByRole('alert')).toContainText('Check the values');await page.getByLabel('Starts (Cyprus local time) UTC offset',{exact:true}).selectOption('180');await save();await saved();check((await state()).closures.length===2,'Explicit summer offset disambiguates autumn fold');
 await page.locator('.operations-content li').first().getByRole('button',{name:'Edit',exact:true}).click();await page.getByLabel('Private reason (optional)',{exact:true}).fill('Updated private synthetic closure');await save();await saved();check((await state()).closures.some(row=>row.reason==='Updated private synthetic closure'),'Dashboard edits closure');
 page.once('dialog',dialog=>void dialog.accept());await page.locator('.operations-content li').first().getByRole('button',{name:'Remove',exact:true}).click();await saved();check((await state()).closures.length===1,'Dashboard removes an unavailable period with confirmation');
 check(!(await owner.client.rpc('save_operational_exception',{business,exception:null!,definition:{kind:'staff',targetId:provider,startsLocal:'2027-01-16T09:00',endsLocal:'2027-01-16T10:00',startOffset:null,endOffset:null,reason:'Private staff holiday'}})).error,'Hosted staff holiday mutation');
 phase='settings dashboard';await page.goto(`${origin}/dashboard/${business}/settings`);await page.getByLabel('Minimum lead time (minutes)',{exact:true}).fill('90');await page.getByLabel('Advance booking horizon (days)',{exact:true}).fill('45');await page.getByLabel('Cancellation cutoff (hours)',{exact:true}).fill('12.5');await page.getByLabel('Slot interval (minutes)',{exact:true}).selectOption('20');await save();await saved();
 workspace=await state();check(workspace.settings?.lead_minutes===90&&workspace.settings.cancellation_cutoff_minutes===750&&workspace.settings.slot_step_minutes===20,'Dashboard persists bounded booking policy');await save();await saved();check((await state()).settings?.policy_version===2,'Booking policy version increments');
 const serviceDefinition={name:'Fictional browser service',description:'Fictional service for hosted tests',categoryId:'20000000-0000-4000-8000-000000000001',priceCents:1999,durationMinutes:45,bufferBeforeMinutes:5,bufferAfterMinutes:10,active:true,locationIds:[location],staffIds:[provider,linkedStaff]};
 phase='hosted authorization';
 check(Boolean((await outsider.client.rpc('get_operational_workspace',{business})).error),'Unrelated tenant cannot read operations');
 check(Boolean((await staff.client.rpc('save_operational_service',{business,service,definition:serviceDefinition})).error),'Staff service mutation denied');
 check(Boolean((await manager.client.rpc('save_booking_settings',{business,settings:{leadMinutes:60,horizonDays:60,cancellationCutoffMinutes:1440,slotStepMinutes:15}})).error),'Manager policy mutation denied');
 check(Boolean((await manager.client.rpc('save_operational_staff',{business,staff_member:provider,definition:{publicName:'Forbidden link',active:true,locationIds:[location],serviceIds:[service],userId:manager.id}})).error),'Manager account linking denied');
 check(!(await manager.client.rpc('save_operational_service',{business,service,definition:serviceDefinition})).error,'Manager operational service permission');
 const managerContext=await browser.newContext();assert.ok((await managerContext.request.post(`${origin}/auth/actions`,{headers:{Origin:origin},data:{action:'login',email:manager.email,password:manager.password}})).ok());const managerPage=await managerContext.newPage();await managerPage.goto(`${origin}/dashboard/${business}/settings`);await expect(managerPage.getByRole('button',{name:'Save changes',exact:true})).toBeDisabled();await managerPage.goto(`${origin}/dashboard/${business}/staff`);await expect(managerPage.locator('select[name="user"]')).toHaveCount(0);check(true,'Actual manager dashboard restricts policy and account-link controls');
 const staffView=await staff.client.rpc('get_operational_workspace',{business});assert.ok(!staffView.error);check(operationalWorkspaceSchema.parse(staffView.data).staff.length===1,'Staff reads only authorized own record');
 check(Boolean((await owner.client.from('services').update({price_cents:0}).eq('id',service)).error),'Unsafe direct service write denied');
 check(Boolean((await owner.client.from('staff_hours').delete().eq('staff_id',provider)).error),'Unsafe direct schedule write denied');
 const foreignLocation=(await db.query("insert into public.locations(business_id,address,city,district) values($1,'Fictional foreign location','Nicosia','Nicosia') returning id",[businesses[1]])).rows[0].id as string;
 check(Boolean((await owner.client.rpc('save_operational_service',{business,service,definition:{...serviceDefinition,name:'Should roll back',locationIds:[foreignLocation]}})).error),'Foreign assignment denied');
 check((await state()).services[0]!.name==='Fictional browser service','Rejected multi-record service mutation rolls back entirely');
 phase='concurrency';
 const second=(await db.query("insert into public.locations(business_id,address,city,district) values($1,'Fictional second location','Limassol','Limassol') returning id",[business])).rows[0].id as string;
 check(!(await owner.client.rpc('save_operational_staff',{business,staff_member:provider,definition:{publicName:'Fictional dashboard provider',active:true,locationIds:[location,second],serviceIds:[service]}})).error,'Provider assigned to multiple locations');
 for(const loc of [location,second])check(!(await owner.client.rpc('replace_weekly_hours',{business,location:loc,staff_member:null!,intervals:loc===location?[{weekday:1,start:'09:00',end:'12:00'},{weekday:1,start:'13:00',end:'17:00'},{weekday:2,start:'09:00',end:'12:00'},{weekday:2,start:'13:00',end:'17:00'},{weekday:3,start:'08:00',end:'20:00'}]:[{weekday:3,start:'08:00',end:'20:00'}]})).error,'Concurrency location opening hours');
 const concurrent=await Promise.all([location,second].map(loc=>owner.client.rpc('replace_weekly_hours',{business,location:loc,staff_member:provider,intervals:[{weekday:3,start:'10:00',end:'12:00'}]})));
 check(concurrent.filter(result=>!result.error).length===1&&concurrent.filter(result=>Boolean(result.error)).length===1,'Real concurrent clients preserve cross-location staff exclusion');
 const backend=(await db.query('select pg_backend_pid() as pid')).rows[0].pid as number;
 await db.query('begin');await db.query('select id from public.businesses where id=$1 for update',[business]);
 const waiting=Promise.resolve(manager.client.rpc('save_operational_service',{business,service,definition:{...serviceDefinition,name:'Revoked queued mutation'}}));
 let blocked=false;for(let attempt=0;attempt<80;attempt++){const result=await db.query('select exists(select 1 from pg_stat_activity where $1=any(pg_blocking_pids(pid))) as blocked',[backend]);if(result.rows[0].blocked){blocked=true;break;}await delay(50);}
 assert.ok(blocked,'A real RPC must wait on business lock');
 await db.query("update public.business_members set status='inactive' where business_id=$1 and user_id=$2",[business,manager.id]);await db.query('commit');
 check(Boolean((await waiting).error),'Live membership rechecked after acquiring queued business lock');check((await state()).services[0]!.name==='Fictional browser service','Revoked queued mutation made no change');
 phase='public projection';
 const slug=`stage05-${run}`;check(!(await owner.client.rpc('save_business_profile',{business,profile:{name:`Fictional Stage05 ${run}`,slug,description:'Fictional operational acceptance listing. Appointments remain unavailable.',categoryId:'20000000-0000-4000-8000-000000000001',phone:'+357 22000000',email:'',website:'',location:{address:'Fictional operations address',city:'Limassol',district:'Limassol',latitude:null,longitude:null,timezone:'Europe/Nicosia'}}})).error,'Existing draft profile preserved');
 assert.ok(!(await owner.client.rpc('request_business_publication',{business})).error);await db.query("select private.decide_business_publication($1,'approve','stage05 synthetic test','Invocation-owned fictional listing')",[business]);
 const publicClient=sdk();const listing=await publicClient.rpc('get_public_business',{business_slug:slug});assert.ok(!listing.error);const publicBusiness=publicBusinessSchema.parse(listing.data);
 check(publicBusiness.services[0]?.priceCents===1999&&publicBusiness.services[0].durationMinutes===45,'Shared public contract returns exact active inventory');
 check(publicBusiness.staff.length===2&&!JSON.stringify(listing.data).includes('user_id')&&!JSON.stringify(listing.data).includes('Private'),'No private staff identity, schedules or reasons exposed');
 await page.goto(`${origin}/book/${slug}`);await expect(page.getByRole('heading',{name:'Fictional browser service',exact:true})).toBeVisible();await expect(page.getByRole('link',{name:'Book an appointment',exact:true})).toBeVisible();check(true,'Actual Next public profile displays inventory with a live booking entry');
 const mobileContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const mobilePage=await mobileContext.newPage();await mobilePage.goto(`http://localhost:8081/business/${slug}?preview=live`);await expect(mobilePage.getByText('Fictional browser service',{exact:true})).toBeVisible({timeout:60000});await expect(mobilePage.getByText('Fictional dashboard provider',{exact:true})).toBeVisible();await expect(mobilePage.getByRole('link',{name:'Book an appointment',exact:true})).toBeVisible();check(true,'Actual Expo live profile displays same hosted inventory with a live booking entry');
 check(!(await owner.client.rpc('save_operational_service',{business,service,definition:{...serviceDefinition,active:false}})).error,'Service soft deactivation');check(publicBusinessSchema.parse((await publicClient.rpc('get_public_business',{business_slug:slug})).data).services.length===0,'Inactive service and ineligible staff disappear from public options');
 check(!(await owner.client.rpc('save_operational_service',{business,service,definition:serviceDefinition})).error,'Service can reactivate');
 phase='responsive dashboard';await page.goto(`${origin}/dashboard/${business}/staff`);await page.setViewportSize({width:320,height:900});await page.getByRole('button',{name:'Language',exact:true}).click();await page.getByRole('button',{name:'Σκοτεινή',exact:true}).click();await expect(page.getByRole('heading',{name:'Προσωπικό',exact:true}).first()).toBeVisible();
 check(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'Greek dark dashboard fits 320px');const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();check(axe.violations.length===0,'Operational dashboard accessibility audit');
 const staffContext=await browser.newContext();assert.ok((await staffContext.request.post(`${origin}/auth/actions`,{headers:{Origin:origin},data:{action:'login',email:staff.email,password:staff.password}})).ok());const staffPage=await staffContext.newPage();await staffPage.goto(`${origin}/dashboard/${business}/staff`);await expect(staffPage.getByRole('button',{name:'Save changes',exact:true})).toBeDisabled();check(true,'Actual staff dashboard is read-only');
 console.log(`Stage 0.5 hosted operational acceptance: ${passed} checks passed.`);
}catch(error){console.error(`Stage 0.5 acceptance failed during ${phase}: ${error instanceof assert.AssertionError?error.message:error instanceof Error&&/^(expect|locator|page)/.test(error.message)?error.message.slice(0,1800):'assertion/operation failed; sensitive details suppressed'}`);process.exitCode=1;}
finally{
 await browser.close();
 try{
 await db.query('rollback');
 for(const business of businesses){const result=await db.query('select created_by,name from public.businesses where id=$1',[business]);assert.ok(result.rows.length===1&&users.some(u=>u.id===result.rows[0].created_by)&&result.rows[0].name.startsWith('Fictional Stage05 '));await db.query('delete from public.businesses where id=$1 and created_by=any($2::uuid[])',[business,users.map(u=>u.id)]);}
 await db.query('delete from private.abuse_windows where subject=any($1::text[])',[users.map(u=>u.id)]);
 for(const user of users){await user.client.auth.signOut({scope:'local'});const record=await admin.auth.admin.getUserById(user.id);assert.ok(record.data.user?.app_metadata.rantelio_stage_0_5_synthetic===true&&record.data.user.email===user.email);assert.ok(!(await admin.auth.admin.deleteUser(user.id)).error);}
 console.log(`Cleaned ${users.length} invocation-owned Stage 0.5 accounts and ${businesses.length} businesses.`);
 }catch{console.error('Invocation-only Stage 0.5 cleanup failed.');process.exitCode=1;}
 await db.end();
}
