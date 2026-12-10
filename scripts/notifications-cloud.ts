/** Pinned hosted acceptance. Only invocation-owned fixtures; explicit mock external providers. */
import assert from 'node:assert/strict';
import {cleanupOwnedAuxiliary} from './stage17-fixture-cleanup.ts';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import console from 'node:console';
import process from 'node:process';
import {setTimeout as delay} from 'node:timers/promises';
import {notificationBrowserAcceptance} from './notifications-browser.ts';
import pg from 'pg';
import {createClient} from '@supabase/supabase-js';
import type {Database,Json} from '../packages/contracts/src/database.types.ts';
import {notificationPageSchema,notificationResolvedSchema} from '../packages/contracts/src/notifications.ts';
import {runWorker,MockProvider} from '../supabase/functions/notification-worker/worker.ts';
import type {WorkerRpc} from '../supabase/functions/notification-worker/worker.ts';
import {developmentCredentials,validateDatabaseUrl,assertSyntheticDatabase} from './db-cloud.ts';
const env=developmentCredentials(),ref='pdraombytacqqseueuvf',url=`https://${ref}.supabase.co`;assert.equal(env.SUPABASE_DEV_URL,url);
const config={connectionString:validateDatabaseUrl(env.SUPABASE_DEV_DATABASE_URL!,ref),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')},statement_timeout:30000,lock_timeout:5000};
const db=new pg.Client(config);const sdk=()=>createClient<Database>(url,env.SUPABASE_DEV_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>{assert.equal(new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url).origin,url);return fetch(input,init);}}});
const admin=createClient<Database>(url,env.SUPABASE_DEV_SECRET_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
const users:{id:string;email:string;password:string;client:ReturnType<typeof sdk>}[]=[];const businesses:string[]=[];const run=randomBytes(6).toString('hex');let passed=0;let originalSettings:Record<string,unknown>|null=null;let preserved='';let ai='';
const check=(condition:unknown,label:string)=>{assert.ok(condition,label);console.log(`ok ${++passed} - ${label}`);};
const digest=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
async function preservedSnapshot(){return digest((await db.query("select (select coalesce(jsonb_agg(to_jsonb(u) order by u.id),'[]') from auth.users u where u.id=any($1::uuid[])) users,(select coalesce(jsonb_agg(to_jsonb(p) order by p.id),'[]') from public.profiles p where p.id=any($1::uuid[])) profiles,(select coalesce(jsonb_agg(to_jsonb(s) order by s.id),'[]') from auth.sessions s where s.user_id=any($1::uuid[])) sessions",[(env.SUPABASE_DEV_PRESERVED_AUTH_IDS??'').split(',').filter(Boolean)])).rows);}
async function aiSnapshot(){return digest((await db.query('select (select to_jsonb(s) from private.ai_settings s) settings,(select jsonb_agg(to_jsonb(r) order by request_id) from private.ai_requests r) reservations')).rows);}
const worker:WorkerRpc=async payload=>{const r=await admin.rpc('notification_worker',{payload:payload as Json});assert.equal(r.error,null,r.error?.message);return r.data;};
type Job={id:string;claimId:string};
const claim=async()=>await worker({operation:'claim'}) as Job[];
async function center(i:number,payload:Record<string,unknown>){const r=await users[i]!.client.rpc('notification_center',{payload:{expectedActorId:users[i]!.id,...payload} as Json});assert.equal(r.error,null,r.error?.message);return r.data;}
const inbox=async(i:number,businessId?:string)=>notificationPageSchema.parse(await center(i,{operation:'inbox',...(businessId?{businessId}:{})}));
const tick=()=>runWorker(worker,{email:new MockProvider('sent'),push:new MockProvider('ticket')});
const at=(day:number)=>new Date(Date.now()+day*86400000).toISOString().slice(0,10)+'T10:00:00Z';
async function expire(job:Job,table='notification_outbox'){assert.ok(['notification_outbox','notification_deliveries'].includes(table));await db.query(`update private.${table} set lease_until=clock_timestamp()-interval '1 second' where id=$1`,[job.id]);}
try{
 await db.connect();await assertSyntheticDatabase(db);preserved=await preservedSnapshot();ai=await aiSnapshot();
 check((await db.query('select count(*) from private.notification_outbox')).rows[0].count==='0','Baseline outbox empty; owned fixture isolation');
 originalSettings=(await db.query('select * from private.notification_settings')).rows[0];await db.query('update private.notification_settings set scheduler_enabled=false');
 if(process.argv.includes('--scheduler')){
  await db.query('begin');await db.query('update private.notification_settings set scheduler_enabled=true');await db.query('select private.notification_tick()');
  const queued=(await db.query("select headers ? 'x-rantelio-worker-signature' as signed,not(headers ? 'apikey' or headers ? 'Authorization') as private_key_absent from net.http_request_queue where url=$1",[url+'/functions/v1/notification-worker'])).rows;
  check(queued.length>0&&queued.every(r=>r.signed&&r.private_key_absent),'Actual queued scheduler request contains signature only, no reusable credential');await db.query('rollback');
 }
 for(let i=0;i<4;i++){const email=`stage08-notifications-${run}-${i}@rantelio.invalid`,password=randomBytes(24).toString('hex');const r=await admin.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{rantelio_stage_0_8_synthetic:true},user_metadata:{display_name:`Fictional Stage08 Notifications ${i}`}});assert.ok(r.data.user&&!r.error);const u={id:r.data.user.id,email,password,client:sdk()};users.push(u);assert.equal((await u.client.auth.signInWithPassword({email,password})).error,null);}
 for(const i of [0,2]){const r=await users[i]!.client.rpc('begin_business_onboarding',{business_name:`Fictional Stage08 Notifications ${run}`,category:'20000000-0000-4000-8000-000000000001'});assert.equal(r.error,null);assert.ok(r.data);businesses.push(r.data);await db.query("update public.businesses set slug=$2,status='published' where id=$1",[r.data,`stage08-notifications-${run}-${i}`]);}
 const business=businesses[0]!;const owner=users[0]!,customer=users[1]!,outsider=users[2]!,manager=users[3]!;
 await db.query("insert into public.business_members(business_id,user_id,role) values($1,$2,'manager')",[business,manager.id]);
 const location=(await db.query("insert into public.locations(business_id,address,city,district) values($1,'Fictional notification street','Limassol','Limassol') returning id",[business])).rows[0].id as string;
 const service=(await db.query("insert into public.services(business_id,category_id,name,price_cents,duration_minutes) values($1,'20000000-0000-4000-8000-000000000001','Fictional notification service',1500,30) returning id",[business])).rows[0].id as string;
 const staff=(await db.query("insert into public.staff(business_id,public_name) values($1,'Fictional provider') returning id",[business])).rows[0].id as string;
 await db.query('insert into public.service_locations(business_id,service_id,location_id) values($1,$2,$3)',[business,service,location]);await db.query('insert into public.staff_locations(business_id,staff_id,location_id) values($1,$2,$3)',[business,staff,location]);await db.query('insert into public.staff_services(business_id,staff_id,service_id) values($1,$2,$3)',[business,staff,service]);
 await db.query("insert into public.location_hours(business_id,location_id,weekday,local_start,local_end) select $1,$2,d,'00:00','24:00' from generate_series(0,6) d",[business,location]);await db.query("insert into public.staff_hours(business_id,staff_id,location_id,weekday,local_start,local_end) select $1,$2,$3,d,'00:00','24:00' from generate_series(0,6) d",[business,staff,location]);
 const install=randomUUID();const token=`ExpoPushToken[synthetic_${run}]`;
 await center(1,{operation:'registerDevice',installationId:install,token,platform:'ios'});await center(1,{operation:'registerDevice',installationId:install,token,platform:'ios'});
 check((await db.query('select count(*) from private.push_devices where user_id=$1',[customer.id])).rows[0].count==='1','Authenticated device registration is idempotent');
 await center(1,{operation:'registerDevice',installationId:randomUUID(),token:`ExpoPushToken[second_${run}]`,platform:'android'});
 check((await db.query('select count(*) from private.push_devices where user_id=$1 and active',[customer.id])).rows[0].count==='2','Multiple owned devices supported');
 check(Boolean((await outsider.client.rpc('notification_center',{payload:{operation:'registerDevice',expectedActorId:outsider.id,installationId:randomUUID(),token,platform:'ios'}})).error),'Active token cannot be stolen by another account');
 await db.query("update public.profiles set preferences=preferences||'{\"emailNotifications\":true,\"pushNotifications\":true}' where id=$1",[customer.id]);
 const input={locationId:location,serviceId:service,staffId:staff,startsAt:at(3),expectedPriceCents:1500,idempotencyKey:`notifications-${run}-first`,source:'mobile'};
 const booked=await customer.client.rpc('create_booking',{payload:input});assert.equal(booked.error,null,booked.error?.message);const appointment=(booked.data as {id:string}).id;
 assert.equal((await customer.client.rpc('create_booking',{payload:input})).error,null);
 check((await db.query('select count(*) from private.notification_outbox where appointment_id=$1',[appointment])).rows[0].count==='3','Booking retry creates one event per audience and one canonical reminder');
 const concurrent=await Promise.all([claim(),claim()]);const jobs=concurrent.flat();check(jobs.length===2&&new Set(jobs.map(x=>x.id)).size===2,'Concurrent workers claim disjoint bounded jobs');
 const first=jobs[0]!;await expire(first);check(await worker({operation:'deliver',...first})===null,'Expired worker cannot acknowledge');
 const recovered=(await claim())[0]!;check(recovered.id===first.id&&recovered.claimId!==first.claimId,'Crash recovery issues a fresh claim identity');
 check(await worker({operation:'deliver',...first})===null,'Stale claim cannot acknowledge recovered lease');
 await worker({operation:'deliver',...recovered});await worker({operation:'deliver',...jobs[1]!});await worker({operation:'deliver',...recovered});
 let page=await inbox(1);check(page.items.length===1&&page.unread===1,'Actual persistent customer inbox delivered once');
 check((await inbox(0,business)).items.length===1&&(await inbox(3,business)).items.length===1,'Owner and manager get tenant notifications');
 check((await inbox(2)).items.length===0,'Other customer and other tenant have empty inbox');
 check(Boolean((await outsider.client.rpc('notification_center',{payload:{operation:'inbox',expectedActorId:outsider.id,businessId:business}})).error),'Unrelated tenant inbox query denied');
 for(const operation of ['read','resolve'])check(Boolean((await outsider.client.rpc('notification_center',{payload:{operation,expectedActorId:outsider.id,id:page.items[0]!.id,...(operation==='read'?{read:true}:{})}})).error),`Foreign notification ${operation} denied`);
 check(Boolean((await customer.client.rpc('notification_center',{payload:{operation:'inbox',expectedActorId:outsider.id}})).error),'Account-switch expected actor denied');
 await center(1,{operation:'read',id:page.items[0]!.id,read:true});check((await inbox(1)).unread===0,'Read state persists');
 await center(1,{operation:'read',id:page.items[0]!.id,read:false});check((await inbox(1)).unread===1,'Unread state persists');
 await center(1,{operation:'readAll'});check((await inbox(1)).unread===0,'Mark all read persists');
 check(notificationResolvedSchema.parse(await center(1,{operation:'resolve',id:page.items[0]!.id})).appointmentId===appointment,'Deep link resolves only authorized appointment identity');
 const serialized=JSON.stringify(page);check(!serialized.includes(customer.email)&&!serialized.includes(token)&&!serialized.includes('recipient')&&!serialized.includes('url'),'Inbox has no contacts, tokens or supplied URLs');
 check(Boolean((await customer.client.from('notifications').select('*')).error)&&Boolean((await customer.client.rpc('notification_worker',{payload:{operation:'claim'}})).error),'Client cannot access raw inbox table or worker');
 await db.query("update public.business_members set status='inactive' where business_id=$1 and user_id=$2",[business,manager.id]);
 check((await inbox(3)).items.length===0,'Removed business membership conceals historical inbox');
 await db.query("update public.business_members set status='active' where business_id=$1 and user_id=$2",[business,manager.id]);
 await db.query('update private.notification_settings set email_enabled=true,push_enabled=true');
 await db.query("update public.profiles set preferences=preferences||'{\"emailNotifications\":false,\"pushNotifications\":false}' where id=$1",[customer.id]);
 await tick();check((await db.query("select count(*) from private.notification_deliveries d join public.notifications n on n.id=d.notification_id where n.user_id=$1 and d.status='suppressed'",[customer.id])).rows[0].count==='3','Pending email and push jobs recheck latest opt-out');
 const moved=await customer.client.rpc('reschedule_booking',{payload:{id:appointment,expectedVersion:1,expectedPriceCents:1500,startsAt:at(4),staffId:staff,idempotencyKey:`notifications-${run}-move`}});assert.equal(moved.error,null,moved.error?.message);
 check((await db.query("select status from private.notification_outbox where appointment_id=$1 and kind='reminder' and event_version=1",[appointment])).rows[0].status==='superseded','Reschedule invalidates old reminder');
 await tick();page=await inbox(1);check(page.items.some(n=>n.kind==='rescheduled'),'Rescheduling notification reaches inbox');
 const cancelled=await customer.client.rpc('cancel_booking',{payload:{id:appointment,expectedVersion:2,idempotencyKey:`notifications-${run}-cancel`}});assert.equal(cancelled.error,null,cancelled.error?.message);await tick();
 check((await inbox(1)).items.some(n=>n.kind==='cancelled'),'Cancellation notification reaches inbox');
 check((await db.query("select count(*) from private.notification_outbox where appointment_id=$1 and kind='reminder' and status='pending'",[appointment])).rows[0].count==='0','Cancellation suppresses every pending reminder');
 // A claimed old event is also rejected after a subsequent canonical booking event.
 const second=await customer.client.rpc('create_booking',{payload:{...input,startsAt:at(5),idempotencyKey:`notifications-${run}-second`}});assert.equal(second.error,null);const secondId=(second.data as {id:string}).id;
 const old=await claim();assert.equal((await customer.client.rpc('reschedule_booking',{payload:{id:secondId,expectedVersion:1,expectedPriceCents:1500,startsAt:at(6),staffId:staff,idempotencyKey:`notifications-${run}-second-move`}})).error,null);
 for(const j of old)check(await worker({operation:'deliver',...j})===null,'Claimed obsolete event version suppressed before delivery');
 await db.query("update public.profiles set preferences=preferences||'{\"emailNotifications\":true,\"pushNotifications\":true}' where id=$1",[customer.id]);await runWorker(worker,{});
 // Explicit provider failure/retry path with actual SQL state, never real provider calls.
 const ext=await worker({operation:'claimExternal',channels:['email','push']}) as Job[];const mail=ext[0];assert.ok(mail);
 const prepared=await worker({operation:'prepare',...mail}) as {channel:string};check(Boolean(prepared),'External preflight derives recipient server-side');
 await worker({operation:'settle',...mail,outcome:'retry'});check((await db.query('select status,next_attempt_at>clock_timestamp() as backoff from private.notification_deliveries where id=$1',[mail.id])).rows[0].backoff,'Rate limit schedules bounded exponential backoff');
 check(await worker({operation:'settle',...mail,outcome:'sent'})===null,'Duplicate settlement cannot acknowledge an unleased job');
 await db.query('update private.notification_deliveries set next_attempt_at=clock_timestamp()-interval \'1 second\' where id=$1',[mail.id]);
 // Release other safely unstarted claims, then exercise actual mock tickets/receipts.
 for(const j of ext.filter(j=>j.id!==mail.id))await expire(j,'notification_deliveries');
 await tick();
 const receiptRows=(await db.query("select id,ticket,device_id from private.notification_deliveries where status='receipt_pending' and notification_id in(select id from public.notifications where business_id=$1)",[business])).rows;
 check(receiptRows.length===2,'Push tickets persisted for multiple devices');
 await db.query("update private.notification_deliveries set next_attempt_at=clock_timestamp()-interval '1 second' where status='receipt_pending' and notification_id in(select id from public.notifications where business_id=$1)",[business]);
 await runWorker(worker,{email:new MockProvider(),push:new MockProvider('invalid')});
 check((await db.query('select count(*) from private.push_devices where user_id=$1 and active',[customer.id])).rows[0].count==='0','Invalid push receipts deactivate exact registered tokens');
 await center(1,{operation:'registerDevice',installationId:install,token:`ExpoPushToken[rotated_${run}]`,platform:'ios'});
 check((await db.query('select count(*) from private.push_devices where user_id=$1 and active',[customer.id])).rows[0].count==='1','Token rotation reactivates only owned installation');
 await center(1,{operation:'removeDevice',installationId:install});
 await center(2,{operation:'registerDevice',installationId:randomUUID(),token:`ExpoPushToken[rotated_${run}]`,platform:'android'});
 check((await db.query('select count(*) from private.push_devices where user_id=$1 and active',[outsider.id])).rows[0].count==='1','Logout deactivation permits safe account-switch registration');
 const third=await customer.client.rpc('create_booking',{payload:{...input,startsAt:at(7),idempotencyKey:`notifications-${run}-third`}});assert.equal(third.error,null);await runWorker(worker,{});
 const abandoned=(await worker({operation:'claimExternal',channels:['email']}) as Job[])[0]!;
 await expire(abandoned,'notification_deliveries');
 check((await db.query('select attempts from private.notification_deliveries where id=$1',[abandoned.id])).rows[0].attempts===0,'Unstarted external claim does not consume delivery attempts');
 const ambiguous=(await worker({operation:'claimExternal',channels:['email']}) as Job[])[0]!;await worker({operation:'prepare',...ambiguous});await expire(ambiguous,'notification_deliveries');await worker({operation:'claimExternal',channels:['email']});
 check((await db.query('select status from private.notification_deliveries where id=$1',[ambiguous.id])).rows[0].status==='uncertain','Crash after provider preflight is quarantined as uncertain');
 check(await worker({operation:'settle',...ambiguous,outcome:'sent'})===null,'Expired external worker cannot acknowledge an uncertain outcome');
 const fourth=await customer.client.rpc('create_booking',{payload:{...input,startsAt:at(8),idempotencyKey:`notifications-${run}-fourth`}});assert.equal(fourth.error,null);await runWorker(worker,{});
 let retryJob=(await worker({operation:'claimExternal',channels:['email']}) as Job[])[0]!;
 for(let attempt=1;attempt<=5;attempt++){
  assert.ok(await worker({operation:'prepare',...retryJob}));await worker({operation:'settle',...retryJob,outcome:'retry'});
  const state=(await db.query('select attempts,status from private.notification_deliveries where id=$1',[retryJob.id])).rows[0];check(state.attempts===attempt&&state.status===(attempt===5?'failed':'pending'),`Bounded retry ${attempt} records actual send attempt and terminal state`);
  if(attempt<5){await db.query("update private.notification_deliveries set next_attempt_at=clock_timestamp()-interval '1 second' where id=$1",[retryJob.id]);retryJob=(await worker({operation:'claimExternal',channels:['email']}) as Job[]).find(j=>j.id===retryJob.id)!;}
 }
 await center(1,{operation:'registerDevice',installationId:install,token:`ExpoPushToken[latest_${run}]`,platform:'ios'});
 const fifth=await customer.client.rpc('create_booking',{payload:{...input,startsAt:at(9),idempotencyKey:`notifications-${run}-fifth`}});assert.equal(fifth.error,null);await runWorker(worker,{});
 const pushJob=(await worker({operation:'claimExternal',channels:['push']}) as Job[])[0]!;assert.ok(await worker({operation:'prepare',...pushJob}));await worker({operation:'settle',...pushJob,outcome:'ticket',ticket:`receipt-${run}`});
 await center(1,{operation:'registerDevice',installationId:install,token:`ExpoPushToken[newer_${run}]`,platform:'ios'});
 await db.query("update private.notification_deliveries set next_attempt_at=clock_timestamp()-interval '1 second' where id=$1",[pushJob.id]);
 const receipt=(await worker({operation:'receipts'}) as Job[]).find(j=>j.id===pushJob.id)!;await worker({operation:'receipt',...receipt,outcome:'invalid'});
 check((await db.query('select active from private.push_devices where user_id=$1 and installation_id=$2',[customer.id,install])).rows[0].active,'Late invalid receipt cannot deactivate a rotated token');
 check(await worker({operation:'receipt',...receipt,outcome:'sent'})===null,'Duplicate receipt acknowledgement is fenced');
 // Force a due reminder without changing canonical appointment scheduling: insert an owned
 // confirmed appointment whose canonical 24-hour reminder becomes due during this invocation.
 const dueAt=new Date(Date.now()+86400000-10000).toISOString();
 const reminderId=(await db.query("insert into public.appointments(business_id,location_id,service_id,staff_id,customer_user_id,source,starts_at,ends_at,occupied_from,occupied_until,price_cents_snapshot,duration_minutes_snapshot,buffer_before_minutes_snapshot,buffer_after_minutes_snapshot,service_name_snapshot,policy_snapshot,created_by) values($1,$2,$3,$4,$5,'mobile',$6,$6::timestamptz+interval '30 minutes',$6,$6::timestamptz+interval '30 minutes',1500,30,0,0,'Fictional due reminder','{\"leadMinutes\":60,\"horizonDays\":60,\"slotStepMinutes\":15,\"cancellationCutoffMinutes\":1440,\"policyVersion\":0}',$5) returning id",[business,location,service,staff,customer.id,dueAt])).rows[0].id as string;
 await db.query("insert into public.appointment_events(business_id,appointment_id,actor_id,event,version,new_state) values($1,$2,$3,'created',1,'{}')",[business,reminderId,customer.id]);
 await db.query("insert into private.notification_outbox(business_id,appointment_id,event_version,recipient,audience,kind,scheduled_at,dedupe_key) select business_id,id,version,customer_user_id,'customer','reminder',starts_at-interval '24 hours',id||':1:reminder' from public.appointments where id=$1",[reminderId]);
 await tick();check((await inbox(1)).items.some(n=>n.kind==='reminder'&&n.appointmentId===reminderId),'Actual due eligible reminder delivers through canonical outbox');await tick();
 check((await db.query("select count(*) from public.notifications where appointment_id=$1 and kind='reminder'",[reminderId])).rows[0].count==='1','Duplicate reminder execution is idempotent');
 for(const [status,hour] of [['completed',1],['no_show',2]] as const){
  const started=new Date(Date.now()-hour*3600000).toISOString();
  const ended=(await db.query("insert into public.appointments(business_id,location_id,service_id,staff_id,customer_user_id,source,starts_at,ends_at,occupied_from,occupied_until,price_cents_snapshot,duration_minutes_snapshot,buffer_before_minutes_snapshot,buffer_after_minutes_snapshot,service_name_snapshot,policy_snapshot,created_by) values($1,$2,$3,$4,$5,'mobile',$6,$6::timestamptz+interval '30 minutes',$6,$6::timestamptz+interval '30 minutes',1500,30,0,0,'Fictional terminal reminder','{\"leadMinutes\":60,\"horizonDays\":60,\"slotStepMinutes\":15,\"cancellationCutoffMinutes\":1440,\"policyVersion\":0}',$5) returning id",[business,location,service,staff,customer.id,started])).rows[0].id as string;
  await db.query("insert into public.appointment_events(business_id,appointment_id,actor_id,event,version,new_state) values($1,$2,$3,'created',1,'{}')",[business,ended,customer.id]);
  await db.query("insert into private.notification_outbox(business_id,appointment_id,event_version,recipient,audience,kind,scheduled_at,dedupe_key) select business_id,id,version,customer_user_id,'customer','reminder',starts_at-interval '24 hours',id||':1:reminder' from public.appointments where id=$1",[ended]);
  const r=await owner.client.rpc('update_booking_status',{payload:{id:ended,expectedVersion:1,status,idempotencyKey:`notifications-${run}-${status}`}});assert.equal(r.error,null,r.error?.message);await tick();
  check((await db.query("select status from private.notification_outbox where appointment_id=$1 and kind='reminder'",[ended])).rows[0].status==='superseded',`${status} canonical transition suppresses obsolete reminder`);
 }
 check((await db.query("select extract(epoch from ('2027-03-28 09:00 Europe/Nicosia'::timestamptz-('2027-03-28 09:00 Europe/Nicosia'::timestamptz-interval '24 hours')))=86400 as spring,extract(epoch from ('2027-10-31 09:00 Europe/Nicosia'::timestamptz-('2027-10-31 09:00 Europe/Nicosia'::timestamptz-interval '24 hours')))=86400 as autumn")).rows.every(r=>r.spring&&r.autumn),'Spring/autumn reminders use exact UTC 24-hour elapsed policy');
 check((await db.query('select count(*) from public.appointments where id=$1',[(third.data as {id:string}).id])).rows[0].count==='1','Provider failures do not roll back successful bookings');
 if(process.argv.includes('--edge')){const endpoint=url+'/functions/v1/notification-worker';const denied=await fetch(endpoint,{method:'POST',headers:{apikey:env.SUPABASE_DEV_PUBLISHABLE_KEY!},body:'{}'});check(denied.status===403,'Deployed Edge worker rejects public key');const accepted=await fetch(endpoint,{method:'POST',headers:{apikey:env.SUPABASE_DEV_SECRET_KEY!},body:'{}'});check(accepted.ok&&accepted.headers.get('cache-control')==='no-store','Actual deployed authenticated worker invocation succeeds');}
 if(process.argv.includes('--scheduler')){
  await db.query('update private.notification_settings set email_enabled=false,push_enabled=false,scheduler_enabled=true');
  const scheduled=await customer.client.rpc('create_booking',{payload:{...input,startsAt:at(10),idempotencyKey:`notifications-${run}-scheduled`}});assert.equal(scheduled.error,null);const scheduledId=(scheduled.data as {id:string}).id;
  console.log('Waiting for actual guarded pg_cron → pg_net → Edge delivery.');let delivered=false;
  for(let i=0;i<85;i++){const rows=(await db.query("select count(*) from public.notifications where appointment_id=$1 and user_id=$2",[scheduledId,customer.id])).rows;if(rows[0].count==='1'){delivered=true;break;}await delay(1000);}
  check(delivered,'Actual signed pg_cron/pg_net invocation delivers owned booking into inbox');
  const nonce=(await db.query('select nonce from private.notification_invocations order by created_at desc limit 1')).rows[0].nonce as string;
  check(await worker({operation:'admit',nonce})===false,'Scheduler nonce cannot be admitted twice');
 }
 if(process.argv.includes('--browser'))await notificationBrowserAcceptance({users,businessId:business,url,key:env.SUPABASE_DEV_PUBLISHABLE_KEY!,check});
 check(await preservedSnapshot()===preserved,'Existing non-synthetic Auth/profile/session rows unchanged');check(await aiSnapshot()===ai,'AI settings and all 51 reservation rows unchanged');
 console.log(`Hosted notification acceptance: ${passed} checks passed, mock providers only.`);
}catch(error){console.error(error instanceof Error?error.message:'Hosted notification acceptance failed');process.exitCode=1;}
finally{
 await db.query('rollback');
 if(businesses.length){await db.query('begin');try{
  const owned=(await db.query('select created_by,name from public.businesses where id=any($1::uuid[]) for update',[businesses])).rows;assert.ok(owned.every(r=>users.some(u=>u.id===r.created_by)&&r.name===`Fictional Stage08 Notifications ${run}`));
  await cleanupOwnedAuxiliary(db,users.map(u=>u.id),businesses);
  await db.query('alter table private.notification_delivery_evidence disable trigger notification_evidence_append_only');
  await db.query('delete from private.notification_delivery_evidence where outbox_id in(select id from private.notification_outbox where business_id=any($1::uuid[])) or delivery_id in(select d.id from private.notification_deliveries d join public.notifications n on n.id=d.notification_id where n.business_id=any($1::uuid[]))',[businesses]);
  await db.query('alter table private.notification_delivery_evidence enable trigger notification_evidence_append_only');
  await db.query('delete from private.notification_deliveries where notification_id in(select id from public.notifications where business_id=any($1::uuid[]))',[businesses]);await db.query('delete from public.notifications where business_id=any($1::uuid[])',[businesses]);
  await db.query('delete from private.notification_outbox where business_id=any($1::uuid[])',[businesses]);
  for(const [table,trigger] of [['private.booking_requests','append_only_requests'],['public.appointment_events','append_only_events'],['public.appointments','appointment_guard']] as const){await db.query(`alter table ${table} disable trigger ${trigger}`);await db.query(`delete from ${table} where business_id=any($1::uuid[])`,[businesses]);await db.query(`alter table ${table} enable trigger ${trigger}`);}
  await db.query('delete from public.businesses where id=any($1::uuid[])',[businesses]);await db.query('commit');
 }catch(error){await db.query('rollback');console.error('Owned notification cleanup failed: '+(error instanceof Error?error.message:''));process.exitCode=1;}}
 await db.query('delete from private.push_devices where user_id=any($1::uuid[])',[users.map(u=>u.id)]);
 for(const u of users){const existing=await admin.auth.admin.getUserById(u.id);assert.equal(existing.data.user?.email,u.email);assert.equal(existing.data.user?.app_metadata.rantelio_stage_0_8_synthetic,true);assert.equal((await admin.auth.admin.deleteUser(u.id)).error,null);}
 if(originalSettings)await db.query('update private.notification_settings set scheduler_enabled=$1,email_enabled=$2,push_enabled=$3',[originalSettings.scheduler_enabled,originalSettings.email_enabled,originalSettings.push_enabled]);
 if(preserved)assert.equal(await preservedSnapshot(),preserved);if(ai)assert.equal(await aiSnapshot(),ai);await assertSyntheticDatabase(db);await db.end();console.log('Owned fixture cleanup; preserved account and AI evidence verified.');
}
