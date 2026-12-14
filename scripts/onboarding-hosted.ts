/** Actual installed-RPC concurrency + rollback-only published booking fixture. */
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {mkdirSync,writeFileSync} from 'node:fs';
import process from 'node:process';
import console from 'node:console';
import {createClient} from '@supabase/supabase-js';
import type {Json,Database} from '../packages/contracts/src/index.ts';
import {hostedDb,hostedEnv as e,protectedSnapshot} from './onboarding-hosted-support.ts';
if(process.argv.slice(2).join(' ')!=='--installed')throw Error('Use --installed; never applies DDL');
const db=hostedDb(),sdk=()=>createClient<Database>(e.SUPABASE_DEV_URL!,e.SUPABASE_DEV_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}),admin=createClient(e.SUPABASE_DEV_URL!,e.SUPABASE_DEV_SECRET_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
const marker=`d021-hosted-${randomBytes(8).toString('hex')}`,checks:string[]=[],users:{id:string;client:ReturnType<typeof sdk>;sessionId:string}[]=[],businesses:string[]=[];
let phase='preflight',before:Awaited<ReturnType<typeof protectedSnapshot>>|undefined;
const check=(condition:unknown,label:string)=>{assert.ok(condition,label);checks.push(label);console.log(`ok ${checks.length} - ${label}`);};
const op=(business:string,actor:string,key:string,action:string,definition:Json,id:string|null=null)=>({business,expected_actor:actor,request_id:key,operation:action,entity_id:id!,definition});
const invoke=async(input:ReturnType<typeof op>,client=users[0]!.client)=>client.rpc('save_onboarding_operation',input);
async function actor(){
 const email=`${marker}-${users.length}@rantelio.invalid`,password=randomBytes(24).toString('base64url'),client=sdk();
 const generated=await admin.auth.admin.generateLink({type:'signup',email,password,options:{data:{display_name:'Fictional installed onboarding',locale:'en',onboarding_intent:'professional'}}});assert.ok(!generated.error&&generated.data.user?.id&&generated.data.properties?.hashed_token);
 const verified=await client.auth.verifyOtp({token_hash:generated.data.properties.hashed_token,type:'signup'});assert.ok(!verified.error&&verified.data.session);
 const claims=JSON.parse(Buffer.from(verified.data.session.access_token.split('.')[1]!,'base64url').toString());
 const value={id:generated.data.user.id,client,sessionId:claims.session_id as string};users.push(value);
 assert.ok(!(await admin.auth.admin.updateUserById(value.id,{app_metadata:{rantelio_d021_hosted:marker}})).error);return value;
}
async function race(input:ReturnType<typeof op>){
 const a=hostedDb(),b=hostedDb();await Promise.all([a.connect(),b.connect()]);
 try{
  const [pa,pb]=await Promise.all([a.query('select pg_backend_pid() pid'),b.query('select pg_backend_pid() pid')]);check(pa.rows[0].pid!==pb.rows[0].pid,'Race uses two distinct PostgreSQL connections');
  for(const client of [a,b]){await client.query('begin');await client.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:users[0]!.id,role:'authenticated',session_id:users[0]!.sessionId})]);await client.query('set local role authenticated');}
  const sql='select public.save_onboarding_operation($1,$2,$3,$4,$5,$6) result',args=[input.business,input.expected_actor,input.request_id,input.operation,input.entity_id,input.definition];
  const first=(await a.query(sql,args)).rows[0].result;
  const pending=b.query(sql,args);let waited=false;
  for(let n=0;n<80;n++){const blockers=(await db.query('select $1::integer=any(pg_blocking_pids($2::integer)) waiting',[pa.rows[0].pid,pb.rows[0].pid])).rows[0].waiting;if(blockers){waited=true;break;}await delay(25);}
  check(waited,'Concurrent duplicate actually waits on the original business lock');await a.query('commit');const second=(await pending).rows[0].result;await b.query('commit');assert.deepEqual(second,first);return first as {id:string};
 }finally{await a.query('rollback').catch(()=>{});await b.query('rollback').catch(()=>{});await Promise.all([a.end(),b.end()]);}
}
async function bookingFixture(business:string,location:string,service:string,staff:string,definition:Record<string,Json>){
 await db.query('begin');
 try{
  // Published test state exists only in this rolled-back transaction. No real
  // moderation is bypassed and no published synthetic profile becomes public.
  await db.query("update public.businesses set status='published' where id=$1 and created_by=$2",[business,users[0]!.id]);
  await db.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:users[0]!.id,role:'authenticated',session_id:users[0]!.sessionId})]);await db.query('set local role authenticated');
  const today=new Date(new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Nicosia',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())+'T00:00:00Z');today.setUTCDate(today.getUTCDate()+((8-today.getUTCDay())%7||7));const monday=today.toISOString().slice(0,10),sunday=new Date(+today-86400000).toISOString().slice(0,10);
  const filters={businessId:business,locationId:location,serviceId:service,staffId:staff,dateFrom:monday,dateTo:monday,limit:50};
  const search=async()=>(await db.query('select public.search_available_appointments($1) data',[filters])).rows[0].data as {offers:{localStart:string;startsAt:string;priceCents:number}[]};
  const summary=async(dateFrom=sunday,dateTo=monday)=>(await db.query('select public.get_availability_days($1) data',[{...filters,limit:undefined,dateFrom,dateTo}])).rows[0].data as {days:{date:string;state:string}[]};
  const offers=(await search()).offers;check(offers.length>0,'Installed canonical availability returns real configured offers');
  check(offers.every(offer=>{const time=offer.localStart.slice(11),start=Number(time.slice(0,2))*60+Number(time.slice(3)),from=start-10,to=start+30+10;return [[570,690],[780,870],[990,1080]].some(([a,b])=>from>=a!&&to<=b!);}), 'Duration and both buffers stay within independent staff intervals and outside both business breaks');
  check((await summary()).days.find(day=>day.date===sunday)?.state==='closed','Sunday appears closed in the actual calendar API');
  const first=offers[0]!;const booking=(await db.query('select public.create_booking($1) data',[{serviceId:service,locationId:location,staffId:staff,startsAt:first.startsAt,expectedPriceCents:first.priceCents,idempotencyKey:`${marker}-booking`,expectedActorId:users[0]!.id}])).rows[0].data;assert.ok(booking.id);
  check((await search()).offers.every(offer=>offer.startsAt!==first.startsAt),'Confirmed appointment removes the occupied canonical offer');
  await db.query('savepoint conflicting_edit');let conflict=false;try{await db.query('select public.replace_weekly_hours($1,$2,$3,$4)',[business,location,staff,JSON.stringify([])]);}catch(error){conflict=(error as Error).message==='RESERVATION_CONFLICT';await db.query('rollback to savepoint conflicting_edit');}
  check(conflict,'Schedule edits conflicting with a confirmed appointment are explicitly rejected');
  const preserved=(await db.query('select status,starts_at from public.appointments where id=$1',[booking.id])).rows[0];check(preserved.status==='confirmed'&&Date.parse(preserved.starts_at)===Date.parse(first.startsAt),'Rejected operational edit preserves the confirmed appointment');
  const changed=await db.query('select public.save_onboarding_operation($1,$2,$3,$4,$5,$6)',[business,users[0]!.id,randomUUID(),'service',service,{...definition,priceCents:4200,staffIds:[staff]}]);assert.ok(changed.rowCount);
  check((await search()).offers.every(offer=>offer.priceCents===4200),'Updated service price affects new offers without rewriting existing booking snapshots');
  const savedPrice=(await db.query('select price_cents_snapshot from public.appointments where id=$1',[booking.id])).rows[0].price_cents_snapshot;check(savedPrice===3500,'Confirmed booking retains its original price snapshot after service edit');
  const leaveDate=new Date(+today+7*86400000).toISOString().slice(0,10);filters.dateFrom=leaveDate;filters.dateTo=leaveDate;
  await db.query('select public.save_operational_exception($1,null,$2)',[business,{kind:'staff',targetId:staff,startsLocal:`${leaveDate}T00:00`,endsLocal:`${leaveDate}T23:59`,startOffset:null,endOffset:null,reason:'Invocation-only staff leave'}]);
  check((await search()).offers.length===0,'Actual staff leave removes that professional from availability');
  check((await summary(leaveDate,leaveDate)).days[0]?.state!=='closed','Staff leave is not incorrectly classified as business closure');
  await db.query('select public.save_operational_exception($1,null,$2)',[business,{kind:'location',targetId:location,startsLocal:`${leaveDate}T00:00`,endsLocal:`${leaveDate}T23:59`,startOffset:null,endOffset:null,reason:'Invocation-only business closure'}]);
  check((await summary(leaveDate,leaveDate)).days[0]?.state==='closed','Actual business closure is correctly classified as closed');
  check((await db.query('select status from public.appointments where id=$1',[booking.id])).rows[0].status==='confirmed','Later holidays/time off preserve the existing confirmed appointment');
  const serviceMutation=async(id:string|null,value:Json)=>(await db.query('select public.save_onboarding_operation($1,$2,$3,$4,$5,$6) data',[business,users[0]!.id,randomUUID(),'service',id,value])).rows[0].data;
  const staffMutation=async(id:string|null,value:Json)=>(await db.query('select public.save_onboarding_operation($1,$2,$3,$4,$5,$6) data',[business,users[0]!.id,randomUUID(),'staff',id,value])).rows[0].data;
  const extraService=(await serviceMutation(null,{...definition,name:'Fictional later service',priceCents:1900,durationMinutes:20})).id;
  await serviceMutation(extraService,{...definition,name:'Fictional later service',priceCents:2000,durationMinutes:25,active:false});
  const editedService=(await db.query('select active,price_cents,duration_minutes from public.services where id=$1',[extraService])).rows[0];check(editedService.active===false&&editedService.price_cents===2000&&editedService.duration_minutes===25,'Published owner can add, edit price/duration and deactivate an unbooked service');
  const extraStaffDefinition={publicName:'Fictional later staff',active:true,locationIds:[location],serviceIds:[service]};const extraStaff=(await staffMutation(null,extraStaffDefinition)).id;
  await staffMutation(extraStaff,{...extraStaffDefinition,publicName:'Fictional edited staff',serviceIds:[]});
  const refreshed=(await db.query('select public.get_operational_workspace($1) data',[business])).rows[0].data;
  check(refreshed.staff.some((row:{id:string;public_name:string})=>row.id===extraStaff&&row.public_name==='Fictional edited staff')&&!refreshed.staffServices.some((row:{staff_id:string})=>row.staff_id===extraStaff),'Published staff names and qualifications can be edited and reloaded without altering booked staff');
  const tuesday=new Date(+today+86400000).toISOString().slice(0,10);filters.dateFrom=tuesday;filters.dateTo=tuesday;check((await search()).offers.length===0,'Previously unconfigured weekday has no offers');
  for(const person of [null,staff]){
   const table=person?'staff_hours':'location_hours';const rows=(await db.query(`select weekday,local_start,local_end from public.${table} where business_id=$1 and location_id=$2 ${person?'and staff_id=$3':''}`,[business,location,...(person?[person]:[])])).rows;
   const intervals=rows.map(row=>({weekday:row.weekday,start:row.local_start.slice(0,5),end:row.local_end.slice(0,5)}));intervals.push({weekday:2,start:person?'10:00':'09:00',end:'12:00'});
   await db.query('select public.replace_weekly_hours($1,$2,$3,$4)',[business,location,person,JSON.stringify(intervals)]);
  }
  check((await search()).offers.length>0,'Updated published location and independent staff schedules affect new canonical offers');
  await db.query('select public.save_onboarding_operation($1,$2,$3,$4,null,$5)',[business,users[0]!.id,randomUUID(),'settings',{leadMinutes:15,horizonDays:45,cancellationCutoffMinutes:120,slotStepMinutes:15}]);
  check((await db.query('select horizon_days from public.booking_settings where business_id=$1',[business])).rows[0].horizon_days===45,'Published owner can modify and reload booking preferences');
  check((await db.query('select status from public.appointments where id=$1',[booking.id])).rows[0].status==='confirmed','All later published operational edits preserve existing confirmed bookings');
  await db.query('rollback');
 }catch(error){await db.query('rollback');throw error;}
}
try{
 await db.connect();before=await protectedSnapshot(db);assert.equal(before['private.ai_requests']?.count,51);assert.equal((await db.query('select count(*)::integer n from supabase_migrations.schema_migrations')).rows[0].n,54);
 const owner=await actor(),other=await actor();
 const category=(await db.query('select id from public.categories order by id limit 1')).rows[0].id;
 for(const [index,user]of users.entries()){const result=await user.client.rpc('begin_business_onboarding',{business_name:`Fictional ${marker} ${index}`,category});assert.ok(!result.error&&result.data);businesses.push(result.data);}
 const business=businesses[0]!;
 const profile={name:`Fictional ${marker} 0`,slug:marker,description:'Invocation-owned hosted onboarding acceptance business.',categoryId:category,phone:'22000000',email:'',website:'',location:{address:'Fictional Hosted Road 1',city:'Limassol',district:'Limassol',latitude:null,longitude:null,timezone:'Europe/Nicosia'}};
 assert.ok(!(await owner.client.rpc('save_business_profile',{business,profile})).error);const record=(await owner.client.rpc('get_owner_business',{business})).data as {location:{id:string}};const location=record.location.id;
 const definition={name:'Fictional hosted service',description:'Invocation-only',categoryId:category,priceCents:3500,durationMinutes:30,bufferBeforeMinutes:10,bufferAfterMinutes:10,active:true,locationIds:[location],staffIds:[]};
 phase='service race';const key=randomUUID(),input=op(business,owner.id,key,'service',definition),service=(await race(input)).id;
 check(((await invoke(input)).data as {id?:string}|null)?.id===service,'Lost-response retry returns the original installed service receipt');
 check((await db.query('select count(*)::integer n from public.services where business_id=$1',[business])).rows[0].n===1,'Concurrent service requests create exactly one record');
 check((await invoke({...input,definition:{...definition,priceCents:3600}})).error?.message==='IDEMPOTENCY_CONFLICT','Same key with a conflicting payload is rejected');
 const failedKey=randomUUID(),invalid=await invoke(op(business,owner.id,failedKey,'service',{...definition,priceCents:-1}));check(Boolean(invalid.error),'Invalid installed mutation is rejected');
 check((await db.query('select count(*)::integer n from private.onboarding_operation_receipts where business_id=$1 and request_id=$2',[business,failedKey])).rows[0].n===0,'Failed mutation leaves no successful receipt');
 phase='staff race';const staffDefinition={publicName:'Fictional hosted professional',active:true,locationIds:[location],serviceIds:[service],userId:owner.id},staff=(await race(op(business,owner.id,randomUUID(),'staff',staffDefinition))).id;
 check((await db.query('select count(*)::integer n from public.staff where business_id=$1',[business])).rows[0].n===1,'Concurrent staff requests create exactly one record');
 check((await invoke(op(business,other.id,randomUUID(),'settings',{}),owner.client)).error?.code==='42501','Stale/forged actor remains forbidden');
 check((await invoke(op(business,other.id,key,'service',definition),other.client)).error?.code==='42501','An owner in another tenant cannot replay a receipt');
 const hours=[{weekday:1,start:'09:00',end:'12:00'},{weekday:1,start:'13:00',end:'15:00'},{weekday:1,start:'16:00',end:'19:00'}],staffHours=[{weekday:1,start:'09:30',end:'11:30'},{weekday:1,start:'13:00',end:'14:30'},{weekday:1,start:'16:30',end:'18:00'}];
 assert.ok(!(await owner.client.rpc('replace_weekly_hours',{business,location,staff_member:null!,intervals:hours})).error);assert.ok(!(await owner.client.rpc('replace_weekly_hours',{business,location,staff_member:staff,intervals:staffHours})).error);
 assert.ok(!(await invoke(op(business,owner.id,randomUUID(),'settings',{leadMinutes:0,horizonDays:60,cancellationCutoffMinutes:60,slotStepMinutes:15}))).error);
 phase='canonical booking rollback fixture';await bookingFixture(business,location,service,staff,definition);
 phase='revocation';await db.query('begin');await db.query("insert into public.business_members(business_id,user_id,role) values($1,$2,'owner')",[business,other.id]);await db.query("update public.business_members set status='inactive' where business_id=$1 and user_id=$2",[business,owner.id]);await db.query('commit');
 check((await invoke(input)).error?.code==='42501','Revoked membership cannot replay a previously authorized receipt');
 await db.query('delete from auth.sessions where id=$1 and user_id=$2',[other.sessionId,other.id]);
 check((await invoke(op(businesses[1]!,other.id,randomUUID(),'settings',{}),other.client)).error?.code==='42501','A revoked actual Auth session cannot mutate through its still-held token');
 mkdirSync('docs/evidence/d021-hosted',{recursive:true});writeFileSync('docs/evidence/d021-hosted/concurrency-booking.json',JSON.stringify({kind:'actual-installed-rpc-and-two-postgres-connections',checks,publishedFixture:'rollback-only; never publicly committed',protectedTables:Object.keys(before).length},null,2)+'\n');
 console.log(`Installed concurrency/booking acceptance: ${checks.length} checks passed.`);
}catch(error){await db.query('rollback').catch(()=>{});console.error(`Installed acceptance failed during ${phase}: ${(error as {code?:string}).code??'assertion'}; ${(error as Error).message?.split('\n')[0]?.replace(/https?:\/\/\S+/g,'[URL]')}`);process.exitCode=1;}
finally{
 try{
  for(const user of users){const found=await admin.auth.admin.getUserById(user.id);assert.equal(found.data.user?.app_metadata.rantelio_d021_hosted,marker);}
  for(const business of businesses){const row=(await db.query('select name,created_by from public.businesses where id=$1',[business])).rows[0];assert.ok(row?.name.startsWith(`Fictional ${marker} `)&&users.some(user=>user.id===row.created_by));await db.query('delete from public.businesses where id=$1',[business]);}
  for(const user of users){await db.query('delete from private.abuse_windows where subject=$1',[user.id]);await user.client.auth.signOut({scope:'local'});assert.ok(!(await admin.auth.admin.deleteUser(user.id)).error);}
  if(before)assert.deepEqual(await protectedSnapshot(db),before);console.log('All protected pre-existing data preserved; only captured invocation-owned fixtures removed.');
 }catch{console.error('Invocation cleanup/preservation failed; inspect before rerunning.');process.exitCode=1;}await db.end();
}
