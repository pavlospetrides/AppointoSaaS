/** Real hosted Auth + parallel protected RPC transactions. Every appointment is rolled back; no DDL. */
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {writeFileSync} from 'node:fs';
import {createClient} from '@supabase/supabase-js';
import {hostedDb,hostedEnv,onboardingProject} from './onboarding-hosted-support.ts';
import type {Database} from '../packages/contracts/src/database.types.ts';
const db=hostedDb(),left=hostedDb(),right=hostedDb(),run=randomBytes(8).toString('hex');
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const admin=createClient<Database>(hostedEnv.SUPABASE_DEV_URL!,hostedEnv.SUPABASE_DEV_SECRET_KEY!,options);
const users:{id:string;email:string;claims:Record<string,unknown>;client:ReturnType<typeof createClient<Database>>}[]=[];
const checks:string[]=[];let business:string|undefined,phase='connect',cleanup=false;
const ok=(value:unknown,label:string)=>{assert.ok(value,label);checks.push(label);};
const before=async()=>(await db.query("select p.oid::regprocedure::text signature,md5(pg_get_functiondef(p.oid)) hash,p.proacl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') order by 1")).rows;
let baseline:unknown;
try{
 await db.connect();await left.connect();await right.connect();baseline=await before();
 for(let i=0;i<3;i++){
  phase='synthetic Auth';const email=`audit-race-${run}-${i}@rantelio.invalid`,password=randomBytes(24).toString('base64url');
  const created=await admin.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{rantelio_readiness_race:run},user_metadata:{display_name:'Synthetic readiness race'}});assert.ok(created.data.user&&!created.error);
  const client=createClient<Database>(hostedEnv.SUPABASE_DEV_URL!,hostedEnv.SUPABASE_DEV_PUBLISHABLE_KEY!,options);
  const record={id:created.data.user.id,email,claims:{} as Record<string,unknown>,client};users.push(record);
  const signed=await client.auth.signInWithPassword({email,password});assert.ok(signed.data.session&&!signed.error);
  assert.equal((await client.auth.getUser()).data.user?.id,record.id);
  record.claims=JSON.parse(Buffer.from(signed.data.session.access_token.split('.')[1]!,'base64url').toString('utf8'));
 }
 const owner=users[0]!,a=users[1]!,b=users[2]!;phase='owned business';
 const started=await owner.client.rpc('begin_business_onboarding',{business_name:`Synthetic readiness ${run}`,category:'20000000-0000-4000-8000-000000000001'});assert.ok(started.data&&!started.error);business=started.data;
 assert.equal((await db.query('select created_by from public.businesses where id=$1',[business])).rows[0].created_by,owner.id);
 await db.query("update public.businesses set slug=$2,status='published' where id=$1 and created_by=$3",[business,`audit-race-${run}`,owner.id]);
 const location=(await db.query("insert into public.locations(business_id,address,city,district) values($1,'Synthetic readiness','Limassol','Limassol') returning id",[business])).rows[0].id;
 const service=await owner.client.rpc('save_operational_service',{business,service:null!,definition:{name:'Synthetic readiness service',description:'Isolated rollback test',categoryId:'20000000-0000-4000-8000-000000000001',priceCents:1500,durationMinutes:30,bufferBeforeMinutes:15,bufferAfterMinutes:15,active:true,locationIds:[location],staffIds:[]}});assert.ok(service.data&&!service.error);
 const staff=await owner.client.rpc('save_operational_staff',{business,staff_member:null!,definition:{publicName:'Synthetic provider',active:true,locationIds:[location],serviceIds:[service.data]}});assert.ok(staff.data&&!staff.error);
 for(const staff_member of [null,staff.data])assert.equal((await owner.client.rpc('replace_weekly_hours',{business,location,staff_member:staff_member!,intervals:Array.from({length:7},(_,weekday)=>({weekday,start:'00:00',end:'24:00'}))})).error,null);
 const at=new Date();at.setUTCDate(at.getUTCDate()+5);at.setUTCHours(10,0,0,0);
 const payload=(suffix:string,actor:string,offset=0)=>({serviceId:service.data,locationId:location,staffId:staff.data,startsAt:new Date(at.getTime()+offset*60000).toISOString(),expectedPriceCents:1500,idempotencyKey:`${run}-${suffix}`,expectedActorId:actor});
 const transaction=async(c:typeof left,user:typeof a)=>{await c.query('begin');await c.query('set local role authenticated');await c.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify(user.claims)]);};
 const invoke=async(c:typeof left,p:unknown,manual=false)=>(await c.query(`select public.${manual?'create_manual_booking':'create_booking'}($1::jsonb) result`,[JSON.stringify(p)])).rows[0].result;
 const expectedFailure=async(c:typeof left,p:unknown,code:string,manual=false)=>{await c.query('savepoint expected_failure');try{await invoke(c,p,manual);assert.fail(`Expected ${code}`);}catch(error){assert.equal((error as Error).message,code);}finally{await c.query('rollback to savepoint expected_failure');}};
 for(const manual of [false,true]){
  phase=manual?'manual/customer lock race':'customer/customer lock race';
  await transaction(left,manual?owner:a);await transaction(right,b);
  const lp={...payload(`${manual}-a`,manual?owner.id:a.id),...(manual?{contactName:'Synthetic contact',contactPhone:'00000000'}:{})};
  const first=await invoke(left,lp,manual);ok(Boolean(first.id),'Protected initial transaction creates one appointment');
  const pending=invoke(right,payload(`${manual}-b`,b.id));const settled=pending.then(value=>({value,error:null}),error=>({value:null,error}));
  let blocked=false;for(let i=0;i<60;i++){if((await db.query('select exists(select 1 from pg_stat_activity where $1::integer=any(pg_blocking_pids(pid))) blocked',[(await left.query('select pg_backend_pid() pid')).rows[0].pid])).rows[0].blocked){blocked=true;break;}await delay(50);}
  ok(blocked,'Actual independent hosted connection waits for business transaction lock');
  await left.query('rollback');const second=await settled;assert.equal(second.error,null);const winner=second.value;
  ok(Boolean(winner.id),'Waiter proceeds after rollback of tentative holder');
  ok((await invoke(right,payload(`${manual}-b`,b.id))).id===winner.id,'Same identity replay returns authoritative original appointment');
  await expectedFailure(right,payload(`${manual}-overlap`,b.id,15),'SLOT_TAKEN');checks.push('Partial overlap rejected');
  await expectedFailure(right,payload(`${manual}-buffer`,b.id,45),'SLOT_TAKEN');checks.push('Buffer-only overlap rejected');
  ok(Boolean((await invoke(right,payload(`${manual}-adjacent`,b.id,60))).id),'Exact occupied-boundary adjacency accepted');
  await expectedFailure(right,{...payload(`${manual}-forged`,a.id,120)},'UNAUTHENTICATED');checks.push('Mismatched expected actor denied');
  await expectedFailure(right,{...payload(`${manual}-manual-forbidden`,b.id,120),contactName:'Synthetic',contactPhone:'00000000'},'FORBIDDEN',true);checks.push('Customer cannot make business manual booking');
  const counted=(await right.query('select count(*)::integer count from public.appointments where business_id=$1',[business])).rows[0].count;ok(counted===2,'Only original and adjacent appointments exist in transaction');
  await right.query('rollback');
  ok((await db.query('select count(*)::integer count from public.appointments where business_id=$1',[business])).rows[0].count===0,'All synthetic appointment mutations rolled back');
 }
 ok(JSON.stringify(await before())===JSON.stringify(baseline),'Function definitions and permissions unchanged');
 cleanup=true;
}catch{console.error(`Hosted rollback race failed at ${phase}; details suppressed.`);process.exitCode=1;}
finally{
 await Promise.allSettled([left.query('rollback'),right.query('rollback')]);await Promise.allSettled([left.end(),right.end()]);
 try{
  if(business){
   const owned=(await db.query('select created_by,name from public.businesses where id=$1',[business])).rows[0];assert.equal(owned.created_by,users[0]?.id);assert.equal(owned.name,`Synthetic readiness ${run}`);
   assert.equal((await db.query('select count(*)::integer count from public.appointments where business_id=$1',[business])).rows[0].count,0);
   await db.query('delete from public.businesses where id=$1 and created_by=$2',[business,users[0]!.id]);
  }
  for(const user of users){const existing=await admin.auth.admin.getUserById(user.id);assert.equal(existing.data.user?.email,user.email);assert.equal(existing.data.user?.app_metadata.rantelio_readiness_race,run);await db.query('delete from private.abuse_windows where subject=$1',[user.id]);assert.equal((await admin.auth.admin.deleteUser(user.id)).error,null);}
  if(baseline)assert.deepEqual(await before(),baseline);
 }catch{cleanup=false;process.exitCode=1;console.error('Owned fixture cleanup blocked; inspect marked fixture. No DDL used.');}
 await db.end();
 writeFileSync('docs/evidence/production-readiness/booking-rollback-races.json',JSON.stringify({capturedAt:new Date().toISOString(),project:onboardingProject,passed:!process.exitCode&&cleanup,checks,fixtureCleanup:cleanup,ddlExecuted:false,claims:'actual Supabase-issued sessions injected into authenticated SQL transactions',limitations:['Every appointment rolled back; no committed REST winner/loser race','Not physical-device or production-capacity evidence']},null,2)+'\n');
 console.log(`Hosted rollback race: ${checks.length} checks; ${process.exitCode?'FAILED':'passed'}.`);
}
