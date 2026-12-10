/** Pinned hosted acceptance, real parallel SDK/SQL connections, owned synthetic cleanup. */
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import pg from 'pg';
import {createClient} from '@supabase/supabase-js';
import type {Database,Json} from '../packages/contracts/src/database.types.ts';
import {bookingConfirmationSchema} from '../packages/contracts/src/booking.ts';
import {developmentCredentials,validateDatabaseUrl,assertSyntheticDatabase} from './db-cloud.ts';
import {testCompletedCleanup} from './booking-cleanup-cloud.ts';
import {benchmarkHosted} from './qa-performance.ts';
import {testStage17Booking} from './stage17-booking-cloud.ts';

if(![undefined,'cleanup','performance','stage17'].includes(process.argv[2])||process.argv.length>3)throw Error('Use no argument, cleanup, performance or stage17');

const env=developmentCredentials(),ref='pdraombytacqqseueuvf';
if(env.SUPABASE_DEV_URL!==`https://${ref}.supabase.co`)throw Error('Pinned development credentials required');
const connection={connectionString:validateDatabaseUrl(env.SUPABASE_DEV_DATABASE_URL!,ref),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')},statement_timeout:20000,connectionTimeoutMillis:15000};
const db=new pg.Client(connection);
const sdk=()=>createClient<Database>(env.SUPABASE_DEV_URL!,env.SUPABASE_DEV_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const admin=createClient<Database>(env.SUPABASE_DEV_URL!,env.SUPABASE_DEV_SECRET_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
const run=randomBytes(8).toString('hex'),businesses:string[]=[];
const users:{id:string;email:string;client:ReturnType<typeof sdk>}[]=[];
let phase='preflight',passed=0;
const check=(condition:unknown,label:string)=>{assert.ok(condition,label);console.log(`ok ${++passed} - ${label}`);};
type Booking={id:string;staffId:string;version:number;status:string;startsAt:string;reference:string};
type Rpc='create_booking'|'create_manual_booking'|'cancel_booking'|'reschedule_booking'|'update_booking_status';
const invoke=async(client:ReturnType<typeof sdk>,rpc:Rpc,payload:Json)=>{
 const result=await client.rpc(rpc,{payload});
 return {data:result.data as unknown as Booking,error:result.error};
};
const key=(name:string)=>`${run}-${name}`;
const iso=(value:Date)=>value.toISOString().replace('.000Z','Z');
let business='',location='',service='',provider='',provider2='';
let day=0;
const start=(hour=10,days?:number)=>{const t=new Date();t.setUTCDate(t.getUTCDate()+(days??(++day+3)));t.setUTCHours(hour,0,0,0);return iso(t);};
const input=(at:string,name:string,staff:string|null=provider,extra:Record<string,Json>={})=>({serviceId:service,locationId:location,startsAt:at,staffId:staff,expectedPriceCents:1500,idempotencyKey:key(name),...extra});
const count=async(at?:string)=>Number((await db.query('select count(*) from public.appointments where business_id=$1 and ($2::timestamptz is null or starts_at=$2)',[business,at??null])).rows[0].count);
const status=async(id:string)=>(await db.query('select * from public.appointments where business_id=$1 and id=$2',[business,id])).rows[0];
async function heldRace(action:()=>Promise<unknown>,during:(holder:pg.Client)=>Promise<void>){
 const holder=new pg.Client(connection);await holder.connect();await holder.query('begin');
 try{
  await holder.query('select id from public.businesses where id=$1 for update',[business]);
  const pending=action();
  // Observe the actual lock wait, not a sequential simulation.
  let blocked=false;
  for(let n=0;n<100;n++){
   const waiting=await holder.query("select exists(select 1 from pg_stat_activity where pg_backend_pid()=any(pg_blocking_pids(pid))) waiting");
   if(waiting.rows[0].waiting){blocked=true;break;}await delay(50);
  }
  check(blocked,'Protected mutation actually waited on a held database lock');
  await during(holder);await holder.query('commit');return await pending;
 }catch(error){await holder.query('rollback');throw error;}finally{await holder.end();}
}
try{
 await db.connect();await assertSyntheticDatabase(db);
 for(let i=0;i<5;i++){
  const email=`stage07-${run}-${i}@rantelio.invalid`,password=randomBytes(24).toString('base64url');
  const created=await admin.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{rantelio_stage_0_7_synthetic:true},user_metadata:{display_name:`Fictional Stage07 ${i}`}});
  assert.ok(created.data.user&&!created.error);const client=sdk();users.push({id:created.data.user.id,email,client});assert.ok(!(await client.auth.signInWithPassword({email,password})).error);
 }
 const [owner,customerA,customerB,staff,manager]=users as [typeof users[number],typeof users[number],typeof users[number],typeof users[number],typeof users[number]];
 const onboard=await owner.client.rpc('begin_business_onboarding',{business_name:`Fictional Stage07 ${run}`,category:'20000000-0000-4000-8000-000000000001'});
 assert.ok(onboard.data&&!onboard.error);business=onboard.data;businesses.push(business);
 await db.query('update public.businesses set slug=$2,status=\'published\' where id=$1',[business,`stage07-${run}`]);
 for(const [account,role]of [[staff,'staff'],[manager,'manager']] as const){
  const invite=await owner.client.rpc('create_business_invitation',{business,recipient:account.email,requested_role:role});assert.ok(!invite.error);
  check(!(await account.client.rpc('redeem_business_invitation',{raw_token:(invite.data as {token:string}).token})).error,`Supported invitation establishes ${role}`);
 }
 location=(await db.query("insert into public.locations(business_id,address,city,district) values($1,'Fictional Stage07 address','Limassol','Limassol') returning id",[business])).rows[0].id;
 const saved=await owner.client.rpc('save_operational_service',{business,service:null!,definition:{name:'Fictional Stage07 service',description:'Synthetic only',categoryId:'20000000-0000-4000-8000-000000000001',priceCents:1500,durationMinutes:30,bufferBeforeMinutes:15,bufferAfterMinutes:15,active:true,locationIds:[location],staffIds:[]}});
 assert.ok(saved.data&&!saved.error);service=saved.data;
 const staffDef={publicName:'Fictional Stage07 provider',active:true,locationIds:[location],serviceIds:[service]};
 const savedStaff=await owner.client.rpc('save_operational_staff',{business,staff_member:null!,definition:{...staffDef,userId:staff.id}});assert.ok(savedStaff.data&&!savedStaff.error);provider=savedStaff.data;
 const week=Array.from({length:7},(_,weekday)=>({weekday,start:'00:00',end:'24:00'}));
 for(const staff_member of [null,provider]){assert.ok(!(await owner.client.rpc('replace_weekly_hours',{business,location,staff_member:staff_member!,intervals:week})).error);}
 if(process.argv[2]==='stage17'){
  phase='Stage17 hosted reliability';
  await testStage17Booking({db,connection,owner,customer:customerA,business,location,service,provider,run,check});
  console.log(`Stage17 hosted booking reliability: ${passed} checks passed.`);
 }else if(process.argv[2]==='performance'){
  phase='bounded performance';
  await benchmarkHosted({db,owner,customer:customerA,otherCustomer:customerB,administrator:manager,business,location,service,provider,run});
 }else if(process.argv[2]==='cleanup'){
  phase='completed cleanup races';
  await testCompletedCleanup({db,connection,owner,customer:customerA,business,location,service,provider,run,check});
  console.log(`Hosted completed-cleanup acceptance: ${passed} checks passed; synthetic invocation ${run}.`);
 }else{
 phase='single provider races';
 const at=start();
 const race=await Promise.all([invoke(customerA.client,'create_booking',input(at,'race-a')),invoke(customerB.client,'create_booking',input(at,'race-b'))]);
 check(race.filter(r=>!r.error).length===1&&race.filter(r=>r.error?.message==='SLOT_TAKEN').length===1,'Two hosted customers: exactly one success for one provider');
 check(await count(at)===1,'Same-slot race persisted exactly one appointment');
 const local=(await db.query("select to_char($1::timestamptz at time zone 'Europe/Nicosia','YYYY-MM-DD') date_key,to_char($1::timestamptz at time zone 'Europe/Nicosia','HH24:MI') slot_start,to_char(($1::timestamptz+interval '15 minutes') at time zone 'Europe/Nicosia','HH24:MI') slot_end",[at])).rows[0];
 const occupiedSearch=await sdk().rpc('search_available_appointments',{filters:{dateFrom:local.date_key,dateTo:local.date_key,timeFrom:local.slot_start,timeTo:local.slot_end,serviceId:service,staffId:provider}});
 check(!occupiedSearch.error&&(occupiedSearch.data as {offers:unknown[]}).offers.length===0,'Actual public hosted availability immediately excludes committed booking');
 const first=race.find(r=>!r.error)!.data;check(bookingConfirmationSchema.safeParse(first).success,'Hosted confirmation satisfies shared strict contract');
 const winningCustomer=race[0]!.error?customerB:customerA;
 const loser=race[0]!.error?customerA:customerB;
 const partial=new Date(at);partial.setUTCMinutes(15);
 check((await invoke(loser.client,'create_booking',input(iso(partial),'partial'))).error?.message==='SLOT_TAKEN','Partial appointment overlap rejected');
 partial.setUTCMinutes(45);
 check((await invoke(loser.client,'create_booking',input(iso(partial),'buffer'))).error?.message==='SLOT_TAKEN','Overlap exclusively in buffers rejected');
 partial.setUTCMinutes(60);
 check(!(await invoke(loser.client,'create_booking',input(iso(partial),'adjacent'))).error,'Exact occupied-boundary adjacency accepted');
 check(await count()===2,'Overlap failures left no extra appointment');
 for(const [name,offset,expectedSuccesses] of [['partial-overlap',15,1],['buffer-only-overlap',45,1],['occupied-adjacency',60,2]] as const){
  const firstAt=start(),secondAt=iso(new Date(Date.parse(firstAt)+offset*60000));
  const competing=await Promise.all([invoke(customerA.client,'create_booking',input(firstAt,`${name}-a`)),invoke(customerB.client,'create_booking',input(secondAt,`${name}-b`))]);
  check(competing.filter(r=>!r.error).length===expectedSuccesses&&competing.filter(r=>r.error).every(r=>r.error?.message==='SLOT_TAKEN'),`Parallel ${name} respects occupied ranges`);
  check(await count(firstAt)+await count(secondAt)===expectedSuccesses,`Parallel ${name} confirms persisted appointment count`);
 }
 phase='cross-location exclusion with parallel connections';
 const otherLocation=(await db.query("insert into public.locations(business_id,address,city,district) values($1,'Fictional Stage07 second location','Limassol','Limassol') returning id",[business])).rows[0].id;
 const directAt=start();
 const raw=async(place:string)=>{
  const c=new pg.Client(connection);await c.connect();
  try{
   await c.query('begin');
   const inserted=await c.query(`insert into public.appointments select (jsonb_populate_record(null::public.appointments,
    (select to_jsonb(a) from public.appointments a where a.id=$1 and a.business_id=$2)||jsonb_build_object('id',gen_random_uuid(),'reference',gen_random_uuid(),'location_id',$3::uuid,'starts_at',$4::timestamptz,'ends_at',$4::timestamptz+interval '30 minutes','occupied_from',$4::timestamptz-interval '15 minutes','occupied_until',$4::timestamptz+interval '45 minutes'))).* returning id`,[first.id,business,place,directAt]);
   // Keep the winner uncommitted briefly so the other live connection waits on
   // the GiST exclusion itself, independently of business serialization.
   await delay(200);await c.query('commit');return {id:inserted.rows[0].id as string,code:null};
  }catch(error){await c.query('rollback');return {id:null,code:(error as {code:string}).code};}finally{await c.end();}
 };
 const cross=await Promise.all([raw(location),raw(otherLocation)]);
 check(cross.filter(r=>r.id).length===1&&cross.some(r=>r.code==='23P01'),'Final GiST constraint: one winner for same provider across two locations on parallel SQL connections');
 check(await count(directAt)===1,'Cross-location constraint persisted exactly one explicitly synthetic raw fixture');
 await db.query('begin');
 await db.query('select id from public.businesses where id=$1 and created_by=$2 for update',[business,owner.id]);
 await db.query('alter table public.appointments disable trigger appointment_guard');
 await db.query('delete from public.appointments where business_id=$1 and id=any($2::uuid[]) and created_by=any($3::uuid[])',[business,cross.flatMap(r=>r.id?[r.id]:[]),users.map(u=>u.id)]);
 await db.query('alter table public.appointments enable trigger appointment_guard');await db.query('commit');
 phase='idempotency races';
 const retryAt=start(),retry=input(retryAt,'same-retry');
 const retries=await Promise.all([invoke(customerA.client,'create_booking',retry),invoke(customerA.client,'create_booking',retry)]);
 check(retries.every(r=>!r.error)&&retries[0]!.data.id===retries[1]!.data.id,'Parallel identical-key retries return original success');
 check(await count(retryAt)===1,'Parallel retries persisted one appointment');
 const conflictAt=start();
 const differentAt=iso(new Date(Date.parse(conflictAt)+3600000));
 const conflicts=await Promise.all([invoke(customerA.client,'create_booking',input(conflictAt,'different-payload')),invoke(customerA.client,'create_booking',input(differentAt,'different-payload'))]);
 check(conflicts.filter(r=>!r.error).length===1&&conflicts.some(r=>r.error?.message==='IDEMPOTENCY_CONFLICT'),'Concurrent valid different payload same key returns idempotency conflict');
 check(await count(conflictAt)+await count(differentAt)===1,'Conflicting retry persisted only one appointment');
 phase='any staff assignment';
 const second=await owner.client.rpc('save_operational_staff',{business,staff_member:null!,definition:{...staffDef,publicName:'Fictional Stage07 second'}});assert.ok(second.data&&!second.error);provider2=second.data;
 assert.ok(!(await owner.client.rpc('replace_weekly_hours',{business,location,staff_member:provider2,intervals:week})).error);
 const anyAt=start();const any=await Promise.all([invoke(customerA.client,'create_booking',input(anyAt,'any-a',null)),invoke(customerB.client,'create_booking',input(anyAt,'any-b',null))]);
 check(any.every(r=>!r.error)&&new Set(any.map(r=>r.data.staffId)).size===2,'Concurrent any-staff deterministically allocates different providers');
 check(await count(anyAt)===2,'Different providers coexist at same instant');
 const deterministic=await invoke(customerA.client,'create_booking',input(start(),'deterministic',null));
 check(deterministic.data.staffId===[provider,provider2].sort()[0],'Any-staff selection stable by provider UUID');
 phase='cancel/reschedule race';
 const originalAt=start();const original=await invoke(customerA.client,'create_booking',input(originalAt,'original'));
 assert.ok(!original.error);const newAt=start();
 const changes=await Promise.all([invoke(customerA.client,'cancel_booking',{id:original.data.id,expectedVersion:1,idempotencyKey:key('cancel-race')}),invoke(customerA.client,'reschedule_booking',{id:original.data.id,expectedVersion:1,startsAt:newAt,expectedPriceCents:1500,idempotencyKey:key('move-race')})]);
 check(changes.filter(r=>!r.error).length===1&&changes.some(r=>r.error?.message==='VERSION_CONFLICT'),'Concurrent cancellation/reschedule: one version wins');
 check((await status(original.data.id)).version===2,'Race increments appointment version once');
 check(Number((await db.query('select count(*) from public.appointment_events where appointment_id=$1',[original.data.id])).rows[0].count)===2,'Race writes exactly initial and winning events');
 const beforeFailure=async()=>JSON.stringify((await db.query(`select version,
 (select count(*) from public.appointment_events where appointment_id=a.id) events,
 (select count(*) from private.booking_requests where appointment_id=a.id) requests,
 (select count(*) from private.notification_outbox where appointment_id=a.id) outbox
 from public.appointments a where id=$1`,[first.id])).rows[0]);
 const originalRecords=await beforeFailure();
 const moved=await invoke(winningCustomer.client,'reschedule_booking',{id:first.id,expectedVersion:1,startsAt:anyAt,expectedPriceCents:1500,idempotencyKey:key('failed-move')});
 check(moved.error?.message==='SLOT_TAKEN','Authorized customer replacement into occupied slot fails with SLOT_TAKEN');
 check((await status(first.id)).starts_at.toISOString()===new Date(at).toISOString(),'Failed replacement preserves original start');
 check(await beforeFailure()===originalRecords,'Occupied-target failure leaves version/events/requests/outbox unchanged');
 phase='schedule/booking races';
 // Real parallel calls: either schedule wins and booking fails, or booking wins
 // and the incompatible schedule edit rolls back. Restore after each case.
 const raceEdit=async(name:string,edit:()=>PromiseLike<{error:{message:string}|null}>,restore:()=>Promise<void>)=>{
  const when=start();const [book,change]=await Promise.all([invoke(customerA.client,'create_booking',input(when,`${name}-book`)),edit()]);
  check(Boolean(book.error)!==Boolean(change.error),`${name} race admits exactly booking or incompatible edit`);
  check(!book.error||book.error.message==='SLOT_TAKEN',`${name} booking failure is authoritative slot conflict`);
  check(!change.error||change.error.message==='RESERVATION_CONFLICT',`${name} edit failure protects actual reservation`);
  if(!book.error){check((await status(book.data.id)).status==='confirmed',`${name} race preserves confirmed reservation`);await invoke(owner.client,'cancel_booking',{id:book.data.id,expectedVersion:1,idempotencyKey:key(`${name}-cancel`)});}
  await restore();
 };
 // A full-week removal would invalidate existing reservations; use provider2 on
 // fresh day-specific closure/time-off instead for true either-winner races.
 const closureAt=start();const closureEnd=new Date(closureAt);closureEnd.setUTCHours(13);
 const closureDefinition={kind:'location',targetId:location,startsLocal:closureAt.slice(0,11)+'11:45',endsLocal:closureAt.slice(0,11)+'15:00',reason:'Synthetic Stage07 race',startOffset:120,endOffset:120};
 const closureRace=await Promise.all([invoke(customerA.client,'create_booking',input(closureAt,'closure-race')),owner.client.rpc('save_operational_exception',{business,exception:null!,definition:closureDefinition})]);
 check(Boolean(closureRace[0].error)!==Boolean(closureRace[1].error),'Closure creation and booking serialize with one incompatible winner');
 check(!closureRace[1].error||closureRace[1].error.message==='RESERVATION_CONFLICT','Closure race fails only for real reservation conflict');
 if(!closureRace[1].error)await owner.client.rpc('remove_operational_exception',{business,exception:closureRace[1].data!,kind:'location'});
 const offAt=start();
 const offRace=await Promise.all([invoke(customerA.client,'create_booking',input(offAt,'absence-race')),owner.client.rpc('save_operational_exception',{business,exception:null!,definition:{kind:'staff',targetId:provider,startsLocal:offAt.slice(0,11)+'11:45',endsLocal:offAt.slice(0,11)+'15:00',reason:'Synthetic Stage07 time off',startOffset:120,endOffset:120}})]);
 check(Boolean(offRace[0].error)!==Boolean(offRace[1].error),'Time-off creation and booking serialize with one incompatible winner');
 check(!offRace[1].error||offRace[1].error.message==='RESERVATION_CONFLICT','Time-off race fails only for real reservation conflict');
 if(!offRace[1].error)await owner.client.rpc('remove_operational_exception',{business,exception:offRace[1].data!,kind:'staff'});
 // Isolate races on second provider after cancelling only invocation-owned bookings.
 for(const row of (await db.query("select id,version from public.appointments where business_id=$1 and staff_id=$2 and status='confirmed'",[business,provider2])).rows)assert.ok(!(await invoke(owner.client,'cancel_booking',{id:row.id,expectedVersion:row.version,idempotencyKey:key(`clear-${row.id}`)})).error);
 const mainProvider=provider;provider=provider2;
 await raceEdit('staff-deactivation',()=>owner.client.rpc('save_operational_staff',{business,staff_member:provider2,definition:{...staffDef,active:false}}),async()=>{assert.ok(!(await owner.client.rpc('save_operational_staff',{business,staff_member:provider2,definition:staffDef})).error);});
 await raceEdit('working-hours',()=>owner.client.rpc('replace_weekly_hours',{business,location,staff_member:provider2,intervals:[]}),async()=>{assert.ok(!(await owner.client.rpc('replace_weekly_hours',{business,location,staff_member:provider2,intervals:week})).error);});
 provider=mainProvider;
 phase='authorization after lock wait';
 const manualAt=start();
 const revoked=await heldRace(()=>invoke(manager.client,'create_manual_booking',{...input(manualAt,'revoked-member'),contactName:'Fictional Caller',contactPhone:'+35700000000'}),async holder=>{
  await holder.query("update public.business_members set status='inactive' where business_id=$1 and user_id=$2",[business,manager.id]);
 });
 check((revoked as Awaited<ReturnType<typeof invoke>>).error?.message==='FORBIDDEN','Membership revocation while waiting enforced after lock');
 check(await count(manualAt)===0,'Revoked waiter leaves no appointment');
 const revokedSessionAt=start();
 const revokedSession=await heldRace(()=>invoke(customerB.client,'create_booking',input(revokedSessionAt,'revoked-session')),async()=>{
  assert.ok(!(await customerB.client.auth.signOut({scope:'global'})).error);
 });
 check((revokedSession as Awaited<ReturnType<typeof invoke>>).error?.message==='UNAUTHENTICATED','Session revocation while waiting enforced after lock');
 check(await count(revokedSessionAt)===0,'Revoked session leaves no appointment');
 phase='privacy and database records';
 check((await customerA.client.from('appointments').select('customer_user_id')).data?.every(row=>row.customer_user_id===customerA.id),'Customer RLS never returns other customer booking');
 const assigned=await staff.client.from('appointments').select('staff_id');check(!assigned.error&&assigned.data.every(a=>a.staff_id===provider),'Staff direct RLS assigned-only');
 const privateRead=await customerA.client.schema('private' as 'public').from('notification_outbox' as 'appointments').select('*');check(Boolean(privateRead.error),'Outbox unavailable through hosted Data API');
 check(Boolean((await customerA.client.from('appointments').delete().eq('business_id',business)).error),'Hosted direct delete denied');
 const integrity=await db.query(`select
 (select count(*) from public.appointments where business_id=$1) appointments,
 (select count(*) from public.appointment_events where business_id=$1) events,
 (select count(*) from private.booking_requests where business_id=$1) requests,
 (select count(*) from private.notification_outbox where business_id=$1) outbox,
 (select count(*)=count(distinct dedupe_key) from private.notification_outbox where business_id=$1) deduped,
 (select count(*) from public.appointments a join public.appointments b on a.id<b.id and a.staff_id=b.staff_id and a.status='confirmed' and b.status='confirmed' and tstzrange(a.occupied_from,a.occupied_until,'[)') && tstzrange(b.occupied_from,b.occupied_until,'[)') where a.business_id=$1) overlap_count`,[business]);
 const records=integrity.rows[0];check(records.events===records.requests&&records.deduped&&records.overlap_count==='0'&&Number(records.outbox)>=Number(records.events),'Database records prove event/request atomicity, outbox dedupe and zero overlaps');
 phase='session expiry after lock wait';
 const session=(await customerA.client.auth.getSession()).data.session!;
 const claims=JSON.parse(Buffer.from(session.access_token.split('.')[1]!,'base64url').toString('utf8')) as {session_id:string};
 const expiry=(await db.query("update auth.sessions set not_after=clock_timestamp()+interval '2 seconds' where id=$1 and user_id=$2 returning not_after",[claims.session_id,customerA.id])).rows[0].not_after as Date;
 const expiryAt=start();
 const expired=await heldRace(()=>invoke(customerA.client,'create_booking',input(expiryAt,'expired-session')),async()=>{
  while(Date.now()<=expiry.getTime()+100)await delay(100);
 });
 check((expired as Awaited<ReturnType<typeof invoke>>).error?.message==='UNAUTHENTICATED','Session expiring during lock wait denied using wall-clock time');
 check(await count(expiryAt)===0,'Expired waiter leaves no appointment/event/request/outbox');
 console.log(`Record evidence: ${JSON.stringify(records)}`);
 console.log(`Hosted Stage 0.7 acceptance: ${passed} checks passed; synthetic invocation ${run}.`);
 }
}catch(error){console.error(`Booking acceptance failed during ${phase}: ${error instanceof assert.AssertionError?error.message:'error details suppressed'}`);if(error instanceof Error)console.error(error.stack?.split('\n').slice(1,3).join('\n'));process.exitCode=1;}
finally{
 // Verify invocation ownership before any cleanup. Temporarily disabling only
 // append-only guards is inside one transaction; AccessExclusive locks prevent
 // others observing disabled guards. Every DELETE has exact invocation scope.
 if(businesses.length){
  await db.query('begin');
  try{
   const owned=await db.query('select id,created_by,name from public.businesses where id=any($1::uuid[]) for update',[businesses]);
   assert.ok(owned.rows.every(b=>b.created_by===users[0]?.id&&b.name===`Fictional Stage07 ${run}`));
   assert.ok((await db.query('select id from public.appointments where business_id=any($1::uuid[]) and not(created_by=any($2::uuid[]))',[businesses,users.map(u=>u.id)])).rows.length===0);
   // The live in-app scheduler may have delivered this invocation's outbox.
   await db.query('alter table private.notification_delivery_evidence disable trigger notification_evidence_append_only');
   await db.query('delete from private.notification_delivery_evidence where outbox_id in(select id from private.notification_outbox where business_id=any($1::uuid[])) or delivery_id in(select d.id from private.notification_deliveries d join public.notifications n on n.id=d.notification_id where n.business_id=any($1::uuid[]))',[businesses]);
   await db.query('alter table private.notification_delivery_evidence enable trigger notification_evidence_append_only');
   await db.query('delete from private.notification_deliveries where notification_id in(select id from public.notifications where business_id=any($1::uuid[]))',[businesses]);
   await db.query('delete from public.notifications where business_id=any($1::uuid[])',[businesses]);
   await db.query('alter table private.admin_audit disable trigger admin_audit_append_only');
   await db.query('delete from private.admin_audit where actor_id=any($1::uuid[]) and target_id=any($2::uuid[])',[users.map(u=>u.id),businesses]);
   await db.query('alter table private.admin_audit enable trigger admin_audit_append_only');
   await db.query('alter table public.appointments disable trigger appointment_guard');
   await db.query('alter table public.appointment_events disable trigger append_only_events');
   await db.query('alter table private.booking_requests disable trigger append_only_requests');
   for(const table of ['private.notification_outbox','private.booking_requests','private.manual_booking_contacts','public.appointment_events','public.appointments'])await db.query(`delete from ${table} where business_id=any($1::uuid[])`,[businesses]);
   await db.query('delete from public.businesses where id=any($1::uuid[])',[businesses]);
   await db.query('alter table public.appointments enable trigger appointment_guard');
   await db.query('alter table public.appointment_events enable trigger append_only_events');
   await db.query('alter table private.booking_requests enable trigger append_only_requests');
   await db.query('commit');
  }catch{await db.query('rollback');console.error('Owned fixture cleanup blocked; records retained for inspection');process.exitCode=1;}
 }
 await db.query('delete from private.abuse_windows where subject=any($1::text[])',[users.map(u=>u.id)]);
 await db.query('delete from private.platform_admins where user_id=any($1::uuid[])',[users.map(u=>u.id)]);
 for(const user of users){const existing=await admin.auth.admin.getUserById(user.id);if(existing.data.user?.email!==user.email||existing.data.user.app_metadata.rantelio_stage_0_7_synthetic!==true){console.error('Auth cleanup ownership mismatch; account retained');process.exitCode=1;continue;}const removed=await admin.auth.admin.deleteUser(user.id);assert.ok(!removed.error);}
 await assertSyntheticDatabase(db);await db.end();
}
