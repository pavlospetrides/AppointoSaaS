/** Focused hosted races; fixtures/credentials/ownership cleanup belong to booking-cloud.ts. */
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import pg from 'pg';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Database,Json} from '../packages/contracts/src/database.types.ts';

type Account={id:string;client:SupabaseClient<Database>};
type Context={db:pg.Client;connection:pg.ClientConfig;owner:Account;customer:Account;business:string;location:string;service:string;provider:string;run:string;check:(value:unknown,label:string)=>void};
export async function testCompletedCleanup(c:Context){
 const {db,connection,owner,customer,business,location,service,provider,run,check}=c;
 const policy={leadMinutes:0,horizonDays:60,cancellationCutoffMinutes:0,slotStepMinutes:5};
 assert.ok(!(await owner.client.rpc('save_booking_settings',{business,settings:policy})).error);
 const definition={name:'Fictional cleanup service',description:'Synthetic cleanup regression',categoryId:'20000000-0000-4000-8000-000000000001',priceCents:1500,durationMinutes:5,bufferBeforeMinutes:0,bufferAfterMinutes:30,active:true,locationIds:[location],staffIds:[provider]};
 assert.ok(!(await owner.client.rpc('save_operational_service',{business,service,definition})).error);
 const anchor=(await db.query('select to_timestamp(floor(extract(epoch from clock_timestamp())/300)*300) anchor')).rows[0].anchor as Date;
 const at=(minutes:number)=>new Date(anchor.getTime()+minutes*60000).toISOString();
 const payload=(minutes:number,key:string,staffId=provider)=>({serviceId:service,locationId:location,staffId,startsAt:at(minutes),expectedPriceCents:1500,idempotencyKey:`${run}-cleanup-${key}`});
 const insert=`insert into public.appointments(business_id,location_id,service_id,staff_id,customer_user_id,source,starts_at,ends_at,occupied_from,occupied_until,price_cents_snapshot,duration_minutes_snapshot,buffer_before_minutes_snapshot,buffer_after_minutes_snapshot,service_name_snapshot,policy_snapshot,created_by)
 values($1,$2,$3,$4,$5,'web',$6::timestamptz,$6::timestamptz+interval '5 minutes',$6::timestamptz,$6::timestamptz+interval '35 minutes',1500,5,0,30,'Fictional ending cleanup fixture',$7::jsonb,$8) returning id`;
 const values=(staffId:string,minutes:number)=>[business,location,service,staffId,customer.id,at(minutes),JSON.stringify({...policy,policyVersion:1}),owner.id];
 const original=(await db.query(insert,values(provider,-5))).rows[0].id as string;
 const transition={id:original,expectedVersion:1,status:'completed',idempotencyKey:`${run}-cleanup-complete`};
 const [completion,competing]=await Promise.all([
  owner.client.rpc('update_booking_status',{payload:transition}),
  customer.client.rpc('create_booking',{payload:payload(5,'competing')}),
 ]);
 check(!completion.error,'Concurrent normal completion succeeds at service end');
 check(competing.error?.message==='SLOT_TAKEN','Booking racing completion cannot consume remaining cleanup');
 const actual=(await db.query('select status,version,ends_at<=clock_timestamp() service_ended,occupied_until>clock_timestamp() cleanup_active from public.appointments where id=$1',[original])).rows[0];
 check(actual.status==='completed'&&actual.version===2&&actual.service_ended&&actual.cleanup_active,'Persisted completed appointment still has active cleanup');
 check(Number((await db.query('select count(*) from public.appointments where business_id=$1',[business])).rows[0].count)===1,'Completion race persists only the original appointment');
 check(Number((await db.query('select count(*) from public.appointment_events where appointment_id=$1',[original])).rows[0].count)===1,'Raw ending fixture has exactly one real completion event');
 check(!(await owner.client.rpc('update_booking_status',{payload:transition})).error,'Completion retry remains idempotent');
 const local=(await db.query("select to_char($1::timestamptz at time zone 'Europe/Nicosia','YYYY-MM-DD') first_date,to_char($2::timestamptz at time zone 'Europe/Nicosia','YYYY-MM-DD') last_date",[at(5),at(105)])).rows[0];
 const filters={dateFrom:local.first_date,dateTo:local.last_date,serviceId:service,staffId:provider,limit:50};
 const publicSearch=await customer.client.rpc('search_available_appointments',{filters});
 check(!publicSearch.error,'Public availability succeeds during completed cleanup');
 const offers=(publicSearch.data as {offers:{startsAt:string}[]}).offers;
 check(!offers.some(o=>Date.parse(o.startsAt)===Date.parse(at(5))),'Public availability excludes remaining cleanup after completion');
 check(offers.some(o=>Date.parse(o.startsAt)===Date.parse(at(30))),'Public availability includes exact completed occupied boundary');
 const future=await customer.client.rpc('create_booking',{payload:payload(100,'future')});assert.ok(!future.error);
 const futureBooking=future.data as {id:string};
 const state=async()=>JSON.stringify((await db.query(`select starts_at,version,
 (select count(*) from public.appointment_events where appointment_id=a.id) events,
 (select count(*) from private.booking_requests where appointment_id=a.id) requests,
 (select count(*) from private.notification_outbox where appointment_id=a.id) outbox
 from public.appointments a where id=$1`,[futureBooking.id])).rows[0]);
 const before=await state();
 const failed=await customer.client.rpc('reschedule_booking',{payload:{id:futureBooking.id,expectedVersion:1,startsAt:at(5),expectedPriceCents:1500,idempotencyKey:`run-${run}-cleanup-failed-move`}});
 check(failed.error?.message==='SLOT_TAKEN'&&await state()===before,'Cleanup-conflicting reschedule preserves original/version/events/requests/outbox');
 const boundary=await customer.client.rpc('create_booking',{payload:payload(30,'boundary')});
 check(!boundary.error,'Authoritative booking accepts exact occupied boundary');
 const moved=await customer.client.rpc('reschedule_booking',{payload:{id:futureBooking.id,expectedVersion:1,startsAt:at(105),expectedPriceCents:1500,idempotencyKey:`${run}-cleanup-self-move`}});
 check(!moved.error&&(moved.data as {version:number}).version===2,'Successful rescheduling still excludes its own occupied interval');
 const cancelled=await customer.client.rpc('cancel_booking',{payload:{id:futureBooking.id,expectedVersion:2,idempotencyKey:`${run}-cleanup-cancel`}});
 check(!cancelled.error,'Valid cancellation succeeds after rescheduling');
 const released=await customer.client.rpc('search_available_appointments',{filters});
 check(!released.error&&(released.data as {offers:{startsAt:string}[]}).offers.some(o=>Date.parse(o.startsAt)===Date.parse(at(105))),'Public availability immediately restores valid cancelled slot');
 check(!(await customer.client.rpc('create_booking',{payload:payload(105,'cancel-rebook')})).error,'Cancellation still releases the full interval immediately');

 // Independent SQL transactions: complete through the protected RPC, keep its
 // transaction open, and observe a raw competing INSERT wait before committing.
 // This exercises final GiST enforcement without relying on booking validation.
 const second=await owner.client.rpc('save_operational_staff',{business,staff_member:null!,definition:{publicName:'Fictional cleanup second provider',active:true,locationIds:[location],serviceIds:[service]}});assert.ok(second.data&&!second.error);
 const provider2=second.data;
 assert.ok(!(await owner.client.rpc('replace_weekly_hours',{business,location,staff_member:provider2,intervals:Array.from({length:7},(_,weekday)=>({weekday,start:'00:00',end:'24:00'}))})).error);
 const ending=(await db.query(insert,values(provider2,-5))).rows[0].id as string;
 const writer=new pg.Client(connection),contender=new pg.Client(connection);
 await writer.connect();await contender.connect();
 try{
  await writer.query('begin');
  const session=(await owner.client.auth.getSession()).data.session!;
  const claims=JSON.parse(Buffer.from(session.access_token.split('.')[1]!,'base64url').toString('utf8')) as Json;
  await writer.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify(claims)]);
  await writer.query('set local role authenticated');
  const writerPid=Number((await writer.query('select pg_backend_pid() pid')).rows[0].pid);
  await writer.query('select public.update_booking_status($1::jsonb)',[JSON.stringify({id:ending,expectedVersion:1,status:'completed',idempotencyKey:`${run}-cleanup-sql-complete`})]);
  const pending=contender.query(insert,values(provider2,5)).then(()=>null,error=>(error as {code:string}).code);
  let observed=false;
  for(let n=0;n<50;n++){
   if((await db.query('select exists(select 1 from pg_stat_activity where $1::integer=any(pg_blocking_pids(pid))) blocked',[writerPid])).rows[0].blocked){observed=true;break;}await delay(50);
  }
  await writer.query('commit');
  const code=await pending;
  check(observed,'Independent overlapping SQL INSERT actually waits for completion transaction');
  check(code==='23P01','Final exclusion rejects remaining cleanup after concurrent completion commits');
  await contender.query('begin');await contender.query(insert,values(provider2,30));await contender.query('rollback');
  check(true,'Final exclusion permits exact occupied boundary after completion');
 }finally{await writer.query('rollback');await contender.query('rollback');await writer.end();await contender.end();}
 const invariants=(await db.query(`select
 (select count(*) from public.appointments a join public.appointments b on a.id<b.id and a.staff_id=b.staff_id and a.status in ('confirmed','completed') and b.status in ('confirmed','completed') and tstzrange(a.occupied_from,a.occupied_until,'[)') && tstzrange(b.occupied_from,b.occupied_until,'[)') where a.business_id=$1) overlap_count,
 (select count(*) from private.booking_requests where business_id=$1 and idempotency_key in ($2,$3)) failed_requests,
 (select count(*)=count(distinct dedupe_key) from private.notification_outbox where business_id=$1) deduped`,[business,`${run}-cleanup-competing`,`run-${run}-cleanup-failed-move`])).rows[0];
 check(invariants.overlap_count==='0'&&invariants.failed_requests==='0'&&invariants.deduped,'Persisted confirmed/completed rows do not overlap; failed requests leave no success records; outbox dedupes');
}
