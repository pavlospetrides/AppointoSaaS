/** Bounded hosted benchmark, called only by booking-cloud's owned-fixture mode. */
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import console from 'node:console';
import type pg from 'pg';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Database} from '../packages/contracts/src/database.types.ts';

type Sample={ms:number;error:string|null};
type Outcome={error:{message:string}|null;data?:unknown};
export function summarizeSamples(samples:Sample[]){
 assert.ok(samples.length>0);
 const values=samples.map(s=>s.ms).sort((a,b)=>a-b),n=values.length;
 const errors=samples.filter(s=>s.error).length,rateLimited=samples.filter(s=>s.error==='RATE_LIMITED').length;
 return {samples:n,meanMs:values.reduce((a,b)=>a+b,0)/n,medianMs:n%2?values[Math.floor(n/2)]!:(values[n/2-1]!+values[n/2]!)/2,p95Ms:values[Math.ceil(n*0.95)-1]!,maxMs:values[n-1]!,errors,errorRate:errors/n,rateLimited,rateLimitRate:rateLimited/n};
}
export async function runBoundedSamples(n:number,concurrency:number,action:(index:number)=>PromiseLike<Outcome>):Promise<Sample[]>{
 assert.ok(Number.isInteger(n)&&n>=1&&n<=24&&Number.isInteger(concurrency)&&concurrency>=1&&concurrency<=3);
 const samples:Sample[]=Array(n);let next=0;
 await Promise.all(Array.from({length:Math.min(concurrency,n)},async()=>{
  while(next<n){const index=next++,before=performance.now();let error:string|null=null;
   try{error=(await action(index)).error?.message??null;}catch{error='network';}
   samples[index]={ms:performance.now()-before,error};
  }
 }));return samples;
}
type Actor={id:string;client:SupabaseClient<Database>};
type Context={db:pg.Client;owner:Actor;customer:Actor;otherCustomer:Actor;administrator:Actor;business:string;location:string;service:string;provider:string;run:string};
function totp(secret:string){
 let bits='';for(const ch of secret.replace(/=/g,'').toUpperCase())bits+='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(ch).toString(2).padStart(5,'0');
 const bytes=Buffer.from((bits.match(/.{8}/g)??[]).map(b=>parseInt(b,2))),counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
 const h=createHmac('sha1',bytes).update(counter).digest(),offset=h[h.length-1]!&15;
 return ((h.readUInt32BE(offset)&0x7fffffff)%1000000).toString().padStart(6,'0');
}
export async function benchmarkHosted(c:Context){
 const {db,owner,customer,otherCustomer,administrator,business,location,service,provider,run}=c;
 const at=(day:number,hour=10)=>{const d=new Date();d.setUTCDate(d.getUTCDate()+day);d.setUTCHours(hour,0,0,0);return d.toISOString();};
 const from=at(3).slice(0,10),to=at(9).slice(0,10);
 const payload=(date:string,key:string)=>({serviceId:service,locationId:location,staffId:provider,startsAt:date,expectedPriceCents:1500,idempotencyKey:`${run}-perf-${key}`});
 const rpc=(actor:Actor,name:keyof Database['public']['Functions'],args:Record<string,unknown>)=>actor.client.rpc(name,args as never);
 const seeded:string[]=[];
 for(let i=0;i<24;i++){
  const actor=i%2?customer:otherCustomer;
  const result=await rpc(actor,'create_booking',{payload:payload(at(3+Math.floor(i/4),8+i%4),`seed-${i}`)});
  assert.equal(result.error,null,result.error?.message);seeded.push((result.data as {id:string}).id);
 }
 // Populate the owned inbox deterministically without claiming unrelated worker jobs.
 // Rows reference real canonical outbox events, and exact-business cleanup owns them.
 await db.query(`insert into public.notifications(outbox_id,user_id,business_id,appointment_id,audience,kind)
  select o.id,a.customer_user_id,o.business_id,a.id,'customer','created' from private.notification_outbox o join public.appointments a on a.id=o.appointment_id
  where o.business_id=$1 and o.kind='created' and o.audience='customer' on conflict(outbox_id,user_id) do nothing`,[business]);
 await db.query('insert into private.platform_admins(user_id,provisioned_by) values($1,$2)',[administrator.id,`Synthetic performance ${run}`]);
 await db.query(`insert into private.admin_audit(actor_id,action,target_id,previous_state,new_state,reason,request_id)
  select $1,'synthetic_performance',$2,'{}','{}','Invocation-owned benchmark audit fixture',gen_random_uuid() from generate_series(1,12)`,[administrator.id,business]);
 const enrolled=await administrator.client.auth.mfa.enroll({factorType:'totp',friendlyName:`Benchmark ${run}`});assert.ok(enrolled.data&&!enrolled.error);
 const verified=await administrator.client.auth.mfa.challengeAndVerify({factorId:enrolled.data.id,code:totp(enrolled.data.totp.secret)});assert.equal(verified.error,null);
 const report:{name:string;phase:string;concurrency:number;summary:ReturnType<typeof summarizeSamples>;raw:Sample[]}[]=[];
 const measure=async(name:string,phase:string,concurrency:number,n:number,action:(index:number)=>PromiseLike<Outcome>)=>{
  const raw=await runBoundedSamples(n,concurrency,action),summary=summarizeSamples(raw);report.push({name,phase,concurrency,summary,raw});console.log(JSON.stringify({name,phase,concurrency,...summary}));
 };
 try{
  const reads:[string,()=>PromiseLike<Outcome>][]=[
   ['marketplace',()=>rpc(customer,'search_marketplace',{filters:{search:run,limit:12}})],
   ['availability',()=>rpc(customer,'search_available_appointments',{filters:{businessId:business,serviceId:service,dateFrom:from,dateTo:from,limit:24}})],
   ['profile',()=>rpc(customer,'get_marketplace_profile',{business_slug:`stage07-${run}`})],
   ['calendar',()=>rpc(owner,'get_business_calendar',{filters:{businessId:business,expectedActorId:owner.id,dateFrom:from,dateTo:to,limit:50}})],
   ['insights',()=>rpc(owner,'business_insights',{payload:{operation:'metrics',businessId:business,expectedActorId:owner.id,dateFrom:from,dateTo:to}})],
   ['customerHistory',()=>rpc(customer,'get_customer_appointments',{filters:{expectedActorId:customer.id,view:'upcoming',limit:20}})],
   ['inbox',()=>rpc(customer,'notification_center',{payload:{operation:'inbox',expectedActorId:customer.id,limit:20}})],
   ['adminQueue',()=>rpc(administrator,'admin_console',{payload:{operation:'businesses',expectedActorId:administrator.id,search:run,limit:20}})],
   ['adminAudit',()=>rpc(administrator,'admin_console',{payload:{operation:'audit',expectedActorId:administrator.id,targetId:business,limit:20}})],
  ];
  for(const [name,read] of reads){
   await measure(name,'first observed request (server cache uncontrolled)',1,1,read);
   for(const concurrency of [1,3])await measure(name,'warm',concurrency,12,read);
  }
  const made:{id:string;version:number}[]=[];
  await measure('confirmation','warm',1,12,async i=>{
   const result=await rpc(customer,'create_booking',{payload:payload(at(15+Math.floor(i/4),8+i%4),`create-${i}`)});
   if(!result.error)made[i]=result.data as typeof made[number];return result;
  });
  await measure('reschedule','warm',1,12,async i=>{
   if(!made[i])return {error:{message:'PREREQUISITE_FAILED'}};
   const result=await rpc(customer,'reschedule_booking',{payload:{id:made[i]!.id,expectedVersion:1,startsAt:at(20+Math.floor(i/4),8+i%4),expectedPriceCents:1500,idempotencyKey:`${run}-perf-move-${i}`}});
   if(!result.error)made[i]=result.data as typeof made[number];return result;
  });
  await measure('cancellation','warm',1,12,async i=>{
   if(!made[i])return {error:{message:'PREREQUISITE_FAILED'}};
   return rpc(customer,'cancel_booking',{payload:{id:made[i]!.id,expectedVersion:made[i]!.version,idempotencyKey:`${run}-perf-cancel-${i}`}});
  });
  // EXPLAIN executes SELECT only, with bounded indexed predicates, inside rollback.
  const plans:Record<string,unknown>={};await db.query('begin');
  try{
   await db.query('set local statement_timeout=10000');
   for(const [name,sql,args] of [
    ['calendar',"select id,starts_at,status from public.appointments where business_id=$1 and starts_at>=$2::date and starts_at<$3::date+1 order by starts_at,id limit 50",[business,from,to]],
    ['history',"select id,starts_at,status from public.appointments where customer_user_id=$1 order by starts_at desc,id limit 20",[customer.id]],
    ['inbox',"select id,created_at from public.notifications where user_id=$1 order by created_at desc,id desc limit 20",[customer.id]],
    ['audit',"select id,created_at from private.admin_audit where target_id=$1 order by created_at desc,id desc limit 20",[business]],
   ] as const){plans[name]=(await db.query('explain(analyze,buffers,format json) '+sql,[...args])).rows;}
  }finally{await db.query('rollback');}
  const dataset=(await db.query(`select (select count(*) from public.businesses) total_businesses,(select count(*) from public.appointments) total_appointments,
   (select count(*) from public.notifications where business_id=$1) owned_notifications,(select count(*) from private.admin_audit where target_id=$1) owned_audit`,[business])).rows[0];
  const evidence={run,recordedAt:new Date().toISOString(),target:'pdraombytacqqseueuvf',environment:{client:'Windows, Node 24.22.3, TLS HTTPS over existing developer network; no shaping',region:'eu-west-1',cold:'First observed requests recorded; database/provider cold start and caches are not controllable',limits:'No quota changes, no privileged application reads, max three read requests and one write request in flight'},dataset:{ownedBusinesses:1,locations:1,services:1,staff:1,users:5,weeklyIntervals:14,seedAppointments:seeded.length,measuredMutationAppointments:12,...dataset},report,plans};
  writeFileSync(`.tools/stage17-performance-${run}.json`,JSON.stringify(evidence,null,2));
  console.log(`Performance artifact: .tools/stage17-performance-${run}.json`);
  assert.equal(report.reduce((sum,r)=>sum+r.summary.errors,0),0,'Every benchmark operation must succeed; failures retained in evidence');
 }finally{
  await db.query('delete from private.platform_admins where user_id=$1',[administrator.id]);
 }
}
