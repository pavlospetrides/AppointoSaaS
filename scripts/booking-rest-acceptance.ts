/** Pinned hosted REST acceptance. Retains cancelled synthetic history; never disables triggers or executes DDL. */
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createClient} from '@supabase/supabase-js';
import {hostedDb,hostedEnv,onboardingProject} from './onboarding-hosted-support.ts';
import type {Database,Json} from '../packages/contracts/src/database.types.ts';
import {bookingConfirmationSchema,bookingErrorCodeSchema} from '../packages/contracts/src/booking.ts';

const args=process.argv.slice(2);assert.ok(args.length===0||args.length===1&&args[0]==='--cleanup');
const journal='.tools/booking-rest-acceptance.json',cleanupOnly=args[0]==='--cleanup';
type Ledger={run:string;users:{id:string;email:string}[];business?:string;finalized:boolean};
const previous=existsSync(journal)?JSON.parse(readFileSync(journal,'utf8')) as Ledger:null;
if(!cleanupOnly&&previous&&!previous.finalized)throw Error('PENDING_REST_FIXTURE: run --cleanup first');
const ledger:Ledger=cleanupOnly?previous!:{run:randomBytes(8).toString('hex'),users:[],finalized:false};
assert.ok(ledger&&/^[a-f0-9]{16}$/.test(ledger.run));mkdirSync('.tools',{recursive:true});
const save=()=>writeFileSync(journal,JSON.stringify(ledger,null,2)+'\n');
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(input:RequestInfo|URL,init?:RequestInit)=>fetch(input,{...init,signal:AbortSignal.timeout(20000)})}};
const sdk=()=>createClient<Database>(hostedEnv.SUPABASE_DEV_URL!,hostedEnv.SUPABASE_DEV_PUBLISHABLE_KEY!,options);
const admin=createClient<Database>(hostedEnv.SUPABASE_DEV_URL!,hostedEnv.SUPABASE_DEV_SECRET_KEY!,options),db=hostedDb();
type Client=ReturnType<typeof sdk>;
const clients:Client[]=[],checks:string[]=[],statuses:number[]=[],errorCodes:string[]=[];
let phase='connect',finalized=false;
const ok=(value:unknown,label:string)=>{assert.ok(value,label);checks.push(label);};
const fingerprint=async()=>(await db.query("select p.oid::regprocedure::text signature,md5(pg_get_functiondef(p.oid)) hash,p.proacl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') order by 1")).rows;
let before:unknown;
async function ownedUser(index:number){
 const item=ledger.users[index]!;assert.match(item.email,new RegExp(`^rest-race-${ledger.run}-[0-9]+@rantelio\\.invalid$`));
 const found=await admin.auth.admin.getUserById(item.id);assert.equal(found.data.user?.email,item.email);assert.equal(found.data.user?.app_metadata.rantelio_rest_race,ledger.run);return item;
}
async function ownerSession(){
 if(clients[0])return clients[0];const owner=await ownedUser(0),client=sdk();
 const link=await admin.auth.admin.generateLink({type:'magiclink',email:owner.email});assert.equal(link.error,null);
 const signed=await client.auth.verifyOtp({token_hash:link.data.properties!.hashed_token,type:'magiclink'});assert.equal(signed.error,null);assert.equal(signed.data.user?.id,owner.id);return client;
}
async function finalize(){
 if(ledger.business){
  const owned=(await db.query('select created_by,name from public.businesses where id=$1',[ledger.business])).rows[0];
  assert.equal(owned.created_by,ledger.users[0]?.id);assert.equal(owned.name,`Synthetic REST race ${ledger.run}`);
  const active=(await db.query("select id,version from public.appointments where business_id=$1 and status='confirmed'",[ledger.business])).rows;
  if(active.length){const client=await ownerSession();for(const row of active){const cancelled=await client.rpc('cancel_booking',{payload:{id:row.id,expectedVersion:row.version,idempotencyKey:`${ledger.run}-cleanup-${row.id}`,expectedActorId:ledger.users[0]!.id}});assert.equal(cancelled.error,null);}}
  assert.equal((await db.query("select count(*)::integer count from public.appointments where business_id=$1 and status='confirmed'",[ledger.business])).rows[0].count,0);
  await db.query("update public.businesses set active=false,status='draft' where id=$1 and created_by=$2",[ledger.business,ledger.users[0]!.id]);
 }
 for(let i=0;i<ledger.users.length;i++){
  const user=await ownedUser(i);await clients[i]?.auth.signOut();
  const banned=await admin.auth.admin.updateUserById(user.id,{ban_duration:'876000h'});assert.equal(banned.error,null);
 }
 ledger.finalized=true;save();finalized=true;
}
try{
 await db.connect();before=await fingerprint();
 if(!cleanupOnly){
  save();phase='synthetic Auth';
  for(let i=0;i<3;i++){
   const email=`rest-race-${ledger.run}-${i}@rantelio.invalid`,password=randomBytes(24).toString('base64url');
   const created=await admin.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{rantelio_rest_race:ledger.run},user_metadata:{display_name:'Synthetic REST acceptance'}});assert.equal(created.error,null);ledger.users.push({id:created.data.user!.id,email});save();
   const client=sdk();clients.push(client);assert.equal((await client.auth.signInWithPassword({email,password})).error,null);assert.equal((await client.auth.getUser()).data.user?.id,ledger.users[i]!.id);
  }
  const owner=clients[0]!,a=clients[1]!,b=clients[2]!;phase='owned fixture';
  const started=await owner.rpc('begin_business_onboarding',{business_name:`Synthetic REST race ${ledger.run}`,category:'20000000-0000-4000-8000-000000000001'});assert.ok(started.data&&!started.error);ledger.business=started.data;save();const business=ledger.business;
  await db.query("update public.businesses set slug=$2,status='published' where id=$1 and created_by=$3",[business,`rest-race-${ledger.run}`,ledger.users[0]!.id]);
  const location=(await db.query("insert into public.locations(business_id,address,city,district) values($1,'Synthetic REST acceptance','Limassol','Limassol') returning id",[business])).rows[0].id;
  const service=await owner.rpc('save_operational_service',{business,service:null!,definition:{name:'Synthetic REST service',description:'Synthetic acceptance only',categoryId:'20000000-0000-4000-8000-000000000001',priceCents:1500,durationMinutes:30,bufferBeforeMinutes:15,bufferAfterMinutes:15,active:true,locationIds:[location],staffIds:[]}});assert.ok(service.data&&!service.error);
  const staff=await owner.rpc('save_operational_staff',{business,staff_member:null!,definition:{publicName:'Synthetic provider',active:true,locationIds:[location],serviceIds:[service.data]}});assert.ok(staff.data&&!staff.error);
  for(const staff_member of [null,staff.data])assert.equal((await owner.rpc('replace_weekly_hours',{business,location,staff_member:staff_member!,intervals:Array.from({length:7},(_,weekday)=>({weekday,start:'00:00',end:'24:00'}))})).error,null);
  assert.equal((await owner.rpc('save_booking_settings',{business,settings:{leadMinutes:0,horizonDays:60,cancellationCutoffMinutes:0,slotStepMinutes:15}})).error,null);
  const at=new Date();at.setUTCDate(at.getUTCDate()+6);at.setUTCHours(10,0,0,0);
  const input=(key:string,actor:string,offset=0)=>({serviceId:service.data,locationId:location,staffId:staff.data,startsAt:new Date(at.getTime()+offset*60000).toISOString(),expectedPriceCents:1500,idempotencyKey:`${ledger.run}-${key}`,expectedActorId:actor});
  const invoke=async(client:Client,payload:Json,operation:'create_booking'|'create_manual_booking'|'reschedule_booking'|'cancel_booking'='create_booking')=>{const result=await client.rpc(operation,{payload});statuses.push(result.status);if(result.error){const code=bookingErrorCodeSchema.safeParse(result.error.message);errorCodes.push(code.success?code.data:'UNCLASSIFIED');}return result;};
  const count=async(startsAt:string)=>Number((await db.query('select count(*) from public.appointments where business_id=$1 and starts_at=$2 and status=\'confirmed\'',[business,startsAt])).rows[0].count);
  let manualId='';
  for(const manual of [false,true]){
   phase=manual?'committed manual/customer REST race':'committed customer/customer REST race';
   const first=input(`${manual}-a`,ledger.users[manual?0:1]!.id,manual?120:0),second=input(`${manual}-b`,ledger.users[2]!.id,manual?120:0);
   const results=await Promise.all([invoke(manual?owner:a,manual?{...first,contactName:'Synthetic contact',contactPhone:'00000000'}:first,manual?'create_manual_booking':'create_booking'),invoke(b,second)]);
   ok(results.filter(r=>!r.error).length===1&&results.filter(r=>r.error?.message==='SLOT_TAKEN').length===1,`${phase}: exactly one success and one SLOT_TAKEN`);
   const winner=results.find(r=>!r.error)!;const receipt=bookingConfirmationSchema.parse(winner.data);
   ok(await count(first.startsAt)===1,'Independent SQL connection sees exactly one committed appointment');
   const replay=await invoke(results[0]!.error?b:manual?owner:a,results[0]!.error?second:manual?{...first,contactName:'Synthetic contact',contactPhone:'00000000'}:first,results[0]!.error||!manual?'create_booking':'create_manual_booking');
   ok(!replay.error&&bookingConfirmationSchema.parse(replay.data).id===receipt.id,'Lost-response replay returns the original committed identity');
   if(manual)manualId=receipt.id;
  }
  const manualPayload={...input('manual-confirmed',ledger.users[0]!.id,600),contactName:'Synthetic manual contact',contactPhone:'00000000'};
  const manualSaved=await invoke(owner,manualPayload,'create_manual_booking');assert.equal(manualSaved.error,null);const manualReceipt=bookingConfirmationSchema.parse(manualSaved.data);
  ok((await db.query('select source from public.appointments where id=$1 and business_id=$2',[manualReceipt.id,business])).rows[0].source==='manual','Professional manual REST booking commits its manual source');
  const manualReplay=await invoke(owner,manualPayload,'create_manual_booking');ok(!manualReplay.error&&bookingConfirmationSchema.parse(manualReplay.data).id===manualReceipt.id,'Professional manual retry retains one committed identity');
  phase='parallel identical-key REST retry';
  const stable=input('stable',ledger.users[1]!.id,240);const repeated=await Promise.all([invoke(a,stable),invoke(a,stable)]);
  for(let i=0;i<repeated.length;i++)if(repeated[i]!.error?.message==='TEMPORARY_FAILURE')repeated[i]=await invoke(a,stable);
  ok(repeated.every(r=>!r.error)&&bookingConfirmationSchema.parse(repeated[0]!.data).id===bookingConfirmationSchema.parse(repeated[1]!.data).id,'Concurrent identical-key retries converge on one committed record');ok(await count(stable.startsAt)===1,'Parallel retries persist exactly one appointment');
  phase='buffer and reschedule REST checks';
  const overlap=await invoke(b,input('buffer',ledger.users[2]!.id,285));ok(overlap.error?.message==='SLOT_TAKEN','REST buffer-only overlap rejected');
  const adjacent=await invoke(b,input('adjacent',ledger.users[2]!.id,300));ok(!adjacent.error,'REST occupied-boundary adjacency accepted');
  const receipt=bookingConfirmationSchema.parse(repeated[0]!.data),move={id:receipt.id,expectedVersion:receipt.version,startsAt:input('unused',ledger.users[1]!.id,420).startsAt,expectedPriceCents:1500,idempotencyKey:`${ledger.run}-move`,expectedActorId:ledger.users[1]!.id};
  const moved=await invoke(a,move,'reschedule_booking');ok(!moved.error&&bookingConfirmationSchema.parse(moved.data).version===2,'Customer reschedule commits with authoritative version');
  ok(await count(stable.startsAt)===0,'Reschedule frees original occupied slot');
  const stale=await invoke(a,{...move,idempotencyKey:`${ledger.run}-stale`},'reschedule_booking');ok(stale.error?.message==='VERSION_CONFLICT','Stale-version reschedule rejected with VERSION_CONFLICT');
  const manualDenied=await invoke(b,{...input('forbidden',ledger.users[2]!.id,540),contactName:'Synthetic',contactPhone:'00000000'},'create_manual_booking');ok(manualDenied.error?.message==='FORBIDDEN','Customer cannot create manual business booking');
  ok(Boolean(manualId),'Manual/customer race returned a committed identity');
  const session=(await a.auth.getSession()).data.session!;
  const freshRead=await fetch(`${hostedEnv.SUPABASE_DEV_URL}/rest/v1/rpc/get_customer_appointments`,{method:'POST',headers:{apikey:hostedEnv.SUPABASE_DEV_PUBLISHABLE_KEY!,Authorization:`Bearer ${session.access_token}`,'Content-Type':'application/json'},body:JSON.stringify({filters:{}}),signal:AbortSignal.timeout(20000)});
  ok(freshRead.status===200&&JSON.stringify(await freshRead.json()).includes(receipt.id),'Fresh authenticated REST read observes the committed rescheduled booking');
  const overlapCount=(await db.query("select count(*)::integer count from public.appointments a join public.appointments b on a.id<b.id and a.staff_id=b.staff_id where a.business_id=$1 and a.status in ('confirmed','completed') and b.status in ('confirmed','completed') and tstzrange(a.occupied_from,a.occupied_until,'[)') && tstzrange(b.occupied_from,b.occupied_until,'[)')",[business])).rows[0].count;
  ok(overlapCount===0,'Authoritative committed inventory has zero active overlap pairs');
 }
}catch(error){console.error(`Committed REST acceptance failed at ${phase}: ${error instanceof assert.AssertionError?error.message:'safe details suppressed'}`);process.exitCode=1;}
finally{
 try{await finalize();if(before)assert.deepEqual(await fingerprint(),before);ok(finalized,'Synthetic appointments cancelled, business deactivated and Auth users disabled; history retained');}
 catch{console.error('Synthetic finalization blocked; run --cleanup. No DDL or history deletion attempted.');process.exitCode=1;}
 await db.end();
 writeFileSync('docs/evidence/production-readiness/committed-rest-booking.json',JSON.stringify({capturedAt:new Date().toISOString(),project:onboardingProject,passed:!process.exitCode,cleanupOnly,checks,httpStatuses:statuses,safeErrorCodes:errorCodes,finalized,ddlExecuted:false,protectedHistoryRetained:true,physicalDevice:false,limitations:['Small isolated development fixture; not production capacity','Cancelled synthetic history and disabled test identities retained deliberately']},null,2)+'\n');
 console.log(`Committed REST booking acceptance: ${checks.length} checks, ${process.exitCode?'FAILED':'passed'}.`);
}
