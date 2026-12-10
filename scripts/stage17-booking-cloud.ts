/** Additional actual hosted reliability cases, using booking-cloud's owned fixtures. */
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import pg from 'pg';
import {createClient,type SupabaseClient} from '@supabase/supabase-js';
import type {Database} from '../packages/contracts/src/database.types.ts';
import {developmentCredentials} from './db-cloud.ts';
type Actor={id:string;client:SupabaseClient<Database>};
type Context={db:pg.Client;connection:pg.ClientConfig;owner:Actor;customer:Actor;business:string;location:string;service:string;provider:string;run:string;check:(value:unknown,label:string)=>void};
export async function testStage17Booking(c:Context){
 const {db,connection,owner,customer,business,location,service,provider,run,check}=c;
 const start=(day:number)=>{const d=new Date();d.setUTCDate(d.getUTCDate()+day);d.setUTCHours(10,0,0,0);return d.toISOString();};
 const payload=(at:string,key:string)=>({serviceId:service,locationId:location,staffId:provider,startsAt:at,expectedPriceCents:1500,idempotencyKey:`${run}-17-${key}`});
 const count=async(key:string)=>Number((await db.query('select count(*) from private.booking_requests where actor_id=$1 and idempotency_key=$2',[customer.id,`${run}-17-${key}`])).rows[0].count);
 async function heldChange(at:string,key:string,change:(holder:pg.Client)=>Promise<unknown>){
  const holder=new pg.Client(connection);await holder.connect();let pending:PromiseLike<unknown>|undefined;
  try{
   await holder.query('begin');await holder.query('select id from public.businesses where id=$1 for update',[business]);
   const pid=Number((await holder.query('select pg_backend_pid() pid')).rows[0].pid);
   pending=Promise.resolve(customer.client.rpc('create_booking',{payload:payload(at,key)}));
   let blocked=false;
   for(let n=0;n<100;n++){blocked=(await holder.query('select exists(select 1 from pg_stat_activity where $1=any(pg_blocking_pids(pid))) blocked',[pid])).rows[0].blocked;if(blocked)break;await delay(25);}
   check(blocked,`${key}: independent hosted booking actually waits for business lock`);
   await change(holder);await holder.query('commit');return await pending as {error:{message:string}|null};
  }finally{await holder.query('rollback');if(pending)await pending;await holder.end();}
 }
 const stale=await heldChange(start(3),'price-wait',holder=>holder.query('update public.services set price_cents=1750 where id=$1 and business_id=$2',[service,business]));
 check(stale.error?.message==='PRICE_CHANGED'&&await count('price-wait')===0,'Committed concurrent price change rejects stale price without request/event artifacts');
 await db.query('update public.services set price_cents=1500 where id=$1 and business_id=$2',[service,business]);
 const suspension=await heldChange(start(4),'suspension-wait',holder=>holder.query("update public.businesses set status='suspended' where id=$1",[business]));
 check(suspension.error?.message==='FORBIDDEN'&&await count('suspension-wait')===0,'Committed suspension during lock wait blocks booking without losing existing appointments');
 await db.query("update public.businesses set status='published' where id=$1",[business]);
 // Drop an actual successful HTTP response after fully receiving it. The server
 // transaction has committed, while the requesting adapter sees a network error.
 const env=developmentCredentials();let dropped=false;
 const interrupted=createClient<Database>(env.SUPABASE_DEV_URL!,env.SUPABASE_DEV_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:async(input,init)=>{
  const response=await fetch(input,init);
  if(String(input).endsWith('/rpc/create_booking')&&response.ok&&!dropped){dropped=true;await response.arrayBuffer();throw new TypeError('Synthetic response interruption after commit');}
  return response;
 }}});
 const session=(await customer.client.auth.getSession()).data.session!;assert.equal((await interrupted.auth.setSession({access_token:session.access_token,refresh_token:session.refresh_token})).error,null);
 const interruptedPayload=payload(start(5),'interrupted');const lost=await interrupted.rpc('create_booking',{payload:interruptedPayload});
 check(dropped&&!!lost.error&&await count('interrupted')===1,'Actual committed booking survives a dropped HTTP success response');
 const recovered=await customer.client.rpc('create_booking',{payload:interruptedPayload});
 check(!recovered.error&&await count('interrupted')===1,'Same idempotency key recovers committed result with one appointment/event/request');
 const settings=await owner.client.rpc('save_booking_settings',{business,settings:{leadMinutes:60,horizonDays:365,cancellationCutoffMinutes:180,slotStepMinutes:15}});assert.equal(settings.error,null);
 for(const [hours,allowed] of [[2,false],[4,true]] as const){
  const date=new Date(Math.ceil((Date.now()+hours*3600000)/900000)*900000);
  const booked=await customer.client.rpc('create_booking',{payload:payload(date.toISOString(),`cutoff-${hours}`)});assert.equal(booked.error,null,booked.error?.message);
  const id=(booked.data as {id:string}).id;
  const result=await customer.client.rpc('cancel_booking',{payload:{id,expectedVersion:1,idempotencyKey:`${run}-17-cutoff-cancel-${hours}`}});
  check(allowed?!result.error:result.error?.message==='CANCELLATION_NOT_ALLOWED',`Customer cancellation ${allowed?'outside':'inside'} stored three-hour cutoff enforced`);
  check((await db.query('select status from public.appointments where id=$1',[id])).rows[0].status===(allowed?'cancelled':'confirmed'),'Cutoff result agrees with persisted appointment status');
 }
 const year=new Date().getUTCFullYear()+1;
 const lastSunday=(month:number)=>{const d=new Date(Date.UTC(year,month+1,0));d.setUTCDate(d.getUTCDate()-d.getUTCDay());return d.toISOString().slice(0,10);};
 const spring=lastSunday(2),autumn=lastSunday(9);
 const gap=await customer.client.rpc('search_available_appointments',{filters:{businessId:business,serviceId:service,staffId:provider,dateFrom:spring,dateTo:spring,timeFrom:'03:00',timeTo:'04:00',limit:50}});
 check(!gap.error&&(gap.data as {offers:unknown[]}).offers.length===0,'Europe/Nicosia spring gap produces no fabricated local 03:00–04:00 slots');
 const folds=await Promise.all(['00:30:00Z','01:30:00Z'].map((time,i)=>customer.client.rpc('create_booking',{payload:payload(`${autumn}T${time}`,`fold-${i}`)})));
 check(folds.every(r=>!r.error),'Actual independent hosted requests book both distinct UTC autumn-fold instants');
 const ids=folds.map(r=>(r.data as {id:string}).id);
 const persisted=(await db.query("select count(distinct starts_at) utc,count(distinct starts_at at time zone 'Europe/Nicosia') local from public.appointments where id=any($1::uuid[])",[ids])).rows[0];
 check(persisted.utc==='2'&&persisted.local==='1','Repeated Cyprus 03:30 remains two real UTC identities, respecting buffer adjacency');
}
