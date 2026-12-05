/** Stage 1.6 actual acceptance. Every mutable fixture is created by this invocation. */
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHmac} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import console from 'node:console';
import process from 'node:process';
import pg from 'pg';
import {createClient} from '@supabase/supabase-js';
import type {Database,Json} from '../packages/contracts/src/database.types.ts';
import {privacyAcceptedSchema,privacyRequestPageSchema,privacyExportPageSchema} from '../packages/contracts/src/privacy.ts';
import {assertAuthLockWaits} from './security-auth-lock-acceptance.ts';
import {privacyBrowserAcceptance} from './privacy-browser.ts';
import {developmentCredentials,validateDatabaseUrl,assertSyntheticDatabase} from './db-cloud.ts';
const e=developmentCredentials(),ref='pdraombytacqqseueuvf',url=`https://${ref}.supabase.co`;assert.equal(e.SUPABASE_DEV_URL,url);
const config={connectionString:validateDatabaseUrl(e.SUPABASE_DEV_DATABASE_URL!,ref),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')},statement_timeout:20000,lock_timeout:10000};
const db=new pg.Client(config);
const sdk=()=>createClient<Database>(url,e.SUPABASE_DEV_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const trusted=createClient<Database>(url,e.SUPABASE_DEV_SECRET_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const run=randomBytes(6).toString('hex'),users:{id:string;email:string;password:string;client:ReturnType<typeof sdk>;session:string;claims:Record<string,unknown>;token:string}[]=[],businesses:string[]=[],ledgerIds:string[]=[];
const browserOnly=process.argv.includes('--browser-only'),lateOnly=process.argv.includes('--late-authorization-only');
let passed=0,phase='setup';
const check=(condition:unknown,label:string)=>{assert.ok(condition,label);console.log(`ok ${++passed} - ${label}`);};
const account=(i:number,q:Record<string,unknown>)=>users[i]!.client.rpc('privacy_account',{payload:{expectedActorId:users[i]!.id,...q} as Json});
const admin=(q:Record<string,unknown>)=>users[0]!.client.rpc('privacy_admin',{payload:{expectedActorId:users[0]!.id,...q} as Json});
async function good(i:number,q:Record<string,unknown>){const r=await account(i,q);assert.ok(!r.error,`Privacy ${q.operation} accepted (${r.error?.code??'ok'} ${r.error?.message??''})`);return r.data;}
async function goodAdmin(q:Record<string,unknown>){const r=await admin(q);assert.ok(!r.error,`Admin ${q.operation} accepted (${r.error?.code??'ok'} ${r.error?.message??''})`);return r.data;}
const review=(requestId:string,expectedState:string,action:string)=>({operation:'review',requestId,expectedState,action,reason:'Synthetic review: verified ownership and operational obligations',correlationId:randomUUID(),confirmation:true});
const execute=(requestId:string,expectedState='approved',correlationId=randomUUID())=>({operation:'executeDeletion',requestId,expectedState,reason:'Synthetic reviewed execution; no unresolved responsibilities',correlationId,confirmation:true});
async function request(i:number,kind:string){return privacyAcceptedSchema.parse(await good(i,{operation:'submit',kind,retryKey:randomUUID(),confirmation:true,policyVersion:'2026-12-05'})).requestId!;}
async function approve(id:string){await goodAdmin(review(id,'received','review'));await goodAdmin(review(id,'reviewing','approve'));}
function totp(secret:string){let bits='';for(const c of secret.replace(/=/g,'').toUpperCase())bits+='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5,'0');const bytes=Buffer.from((bits.match(/.{8}/g)??[]).map(b=>parseInt(b,2))),counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));const h=createHmac('sha1',bytes).update(counter).digest(),offset=h[h.length-1]!&15;return ((h.readUInt32BE(offset)&0x7fffffff)%1000000).toString().padStart(6,'0');}
async function refreshIdentity(i:number){const s=(await users[i]!.client.auth.getSession()).data.session;assert.ok(s);users[i]!.token=s.access_token;users[i]!.claims=JSON.parse(Buffer.from(s.access_token.split('.')[1]!,'base64url').toString());users[i]!.session=String(users[i]!.claims.session_id);}
async function claims(client:pg.Client,i:number){await client.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify(users[i]!.claims)]);await client.query('set local role authenticated');}
async function snapshot(){return (await db.query("select (select jsonb_agg(to_jsonb(s)) from private.ai_settings s) ai,(select jsonb_agg(to_jsonb(r) order by request_id) from private.ai_requests r) ledger,(select jsonb_agg(to_jsonb(n)) from private.notification_settings n) notifications")).rows;}
let before:unknown;
async function lateAuthorizationAcceptance(requestId:string){
 phase='late cleanup authorization';
 const target=users[4]!,executor=users[0]!;
 const preparation=await goodAdmin(execute(requestId)) as {executionId:string};
 const device=(await db.query("insert into private.push_devices(user_id,installation_id,session_id,token,platform,active) values($1,$2,$3,$4,'android',false) returning id",[target.id,randomUUID(),target.session,`ExpoPushToken[synthetic${run}]`])).rows[0].id as string;
 assert.ok(!(await trusted.auth.admin.deleteUser(target.id,true)).error,'Supported focused synthetic soft deletion');
 const locker=new pg.Client(config),caller=new pg.Client({...config,lock_timeout:20000});await locker.connect();await caller.connect();
 const previous=(await db.query('select not_after from auth.sessions where id=$1',[executor.session])).rows[0].not_after;
 try{
  const pid=Number((await caller.query('select pg_backend_pid() pid')).rows[0].pid);
  await locker.query('begin');await locker.query('select id from private.push_devices where id=$1 for update',[device]);
  await caller.query('begin');const result=caller.query('select public.finish_privacy_deletion($1,$2)',[requestId,preparation.executionId]).then(()=>'',error=>(error as Error).message);
  let blocked=false;for(let i=0;i<100;i++){if((await db.query('select 1 from pg_locks where pid=$1 and not granted',[pid])).rowCount){blocked=true;break;}await delay(25);}assert.ok(blocked,'Actual device cleanup lock waiter observed');
  await db.query("update auth.sessions set not_after=clock_timestamp()-interval '1 second' where id=$1 and user_id=$2",[executor.session,executor.id]);
  await locker.query('commit');const outcome=await result;await caller.query('rollback');
  check(outcome==='FORBIDDEN','Cleanup rejects an executor whose AAL2 session expired during a late device-row lock wait');
  check((await db.query('select state from private.privacy_deletions where request_id=$1',[requestId])).rows[0].state==='executing','Rejected late authorization leaves recoverable executing state');
 }finally{await locker.query('rollback').catch(()=>undefined);await caller.query('rollback').catch(()=>undefined);await db.query('update auth.sessions set not_after=$2 where id=$1 and user_id=$3',[executor.session,previous,executor.id]);await locker.end();await caller.end();}
 const finish=await trusted.rpc('finish_privacy_deletion',{request:requestId,execution:preparation.executionId});check(!finish.error,'A currently authorized executor can retry and complete finalization');
}
async function cleanup(){
 const ids=users.map(u=>u.id);if(!ids.length)return;
 const ownedPaths=(await db.query('select object_key path from public.business_media where business_id=any($1::uuid[]) union select object_path path from private.media_cleanup where business_id=any($1::uuid[])',[businesses])).rows.map(r=>String(r.path));
 if(ownedPaths.length){assert.ok(ownedPaths.every(path=>businesses.some(b=>path.startsWith(b+'/'))),'Storage cleanup paths belong to invocation-owned businesses');assert.ok(!(await trusted.storage.from('business-media').remove(ownedPaths)).error,'Supported invocation-owned storage cleanup');}
 await db.query('begin');
 try{
  const owned=(await db.query('select id,created_by,name from public.businesses where id=any($1::uuid[]) for update',[businesses])).rows;
  assert.ok(owned.every(b=>ids.includes(b.created_by)&&b.name===`Fictional Stage08 Security ${run}`),'Cleanup touches only invocation-owned businesses');
  for(const [table,trigger,where] of [
   ['private.privacy_audit','privacy_audit_append_only','actor_id=any($1::uuid[]) or request_id in(select id from public.customer_requests where user_id=any($1::uuid[]))'],
   ['private.consent_history','consent_history_append_only','user_id=any($1::uuid[])'],
   ['private.retention_runs','retention_runs_append_only','subject=any($1::uuid[])'],
   ['private.admin_audit','admin_audit_append_only','actor_id=any($1::uuid[])'],
   ['private.review_moderation_events','review_audit_append_only','actor_id=any($1::uuid[])'],
   ['private.report_resolutions','report_resolution_append_only','actor_id=any($1::uuid[])'],
  ] as const){await db.query(`alter table ${table} disable trigger ${trigger}`);await db.query(`delete from ${table} where ${where}`,[ids]);await db.query(`alter table ${table} enable trigger ${trigger}`);}
  await db.query('delete from private.privacy_deletions where user_id=any($1::uuid[])',[ids]);
  await db.query('delete from private.privacy_workflows where request_id in(select id from public.customer_requests where user_id=any($1::uuid[]))',[ids]);
  await db.query('delete from public.customer_requests where user_id=any($1::uuid[])',[ids]);
  await db.query('delete from public.review_reports where reporter_id=any($1::uuid[]) or review_id in(select id from public.reviews where business_id=any($2::uuid[]))',[ids,businesses]);
  await db.query('delete from public.reviews where business_id=any($1::uuid[])',[businesses]);
  await db.query('alter table private.notification_delivery_evidence disable trigger notification_evidence_append_only');
  await db.query('delete from private.notification_delivery_evidence where outbox_id in(select id from private.notification_outbox where business_id=any($1::uuid[])) or delivery_id in(select d.id from private.notification_deliveries d join public.notifications n on n.id=d.notification_id where n.business_id=any($1::uuid[]))',[businesses]);
  await db.query('alter table private.notification_delivery_evidence enable trigger notification_evidence_append_only');
  await db.query('delete from private.notification_deliveries where notification_id in(select id from public.notifications where business_id=any($1::uuid[]))',[businesses]);
  await db.query('delete from public.notifications where business_id=any($1::uuid[])',[businesses]);
  await db.query('delete from private.push_devices where user_id=any($1::uuid[])',[ids]);
  await db.query('delete from private.notification_outbox where business_id=any($1::uuid[])',[businesses]);
  await db.query('delete from private.manual_booking_contacts where business_id=any($1::uuid[])',[businesses]);
  await db.query('delete from private.management_intents where actor_id=any($1::uuid[])',[ids]);
  for(const [table,trigger] of [['private.booking_requests','append_only_requests'],['public.appointment_events','append_only_events'],['public.appointments','appointment_guard']] as const){await db.query(`alter table ${table} disable trigger ${trigger}`);await db.query(`delete from ${table} where business_id=any($1::uuid[])`,[businesses]);await db.query(`alter table ${table} enable trigger ${trigger}`);}
  await db.query('delete from public.businesses where id=any($1::uuid[])',[businesses]);
  await db.query('delete from private.platform_admins where user_id=any($1::uuid[])',[ids]);
  // These are synthetic accounting fixture rows, with zero provider calls. No retained obligation is removed.
  await db.query('delete from private.ai_requests where request_id=any($1::uuid[]) and actor=any($2::uuid[])',[ledgerIds,ids]);
  await db.query('delete from private.abuse_windows where subject=any($1::text[])',[ids]);
  await db.query('commit');
 }catch(error){await db.query('rollback');throw error;}
 for(const u of users){const existing=await trusted.auth.admin.getUserById(u.id);assert.ok(existing.data.user&&(existing.data.user.app_metadata.invocation===run||!!existing.data.user.deleted_at),'Cleanup Auth identity is invocation-owned or its soft-deleted tombstone');assert.ok(!(await trusted.auth.admin.deleteUser(u.id)).error,'Supported Auth cleanup of invocation-owned user');}
 if(before)assert.ok(JSON.stringify(await snapshot())===JSON.stringify(before),'AI settings/all51 retained reservations/notification configuration unchanged');
 await assertSyntheticDatabase(db);console.log('Invocation-owned fixtures cleaned; original AI ledger and notification configuration unchanged');
}
try{
 await db.connect();await assertSyntheticDatabase(db);before=await snapshot();
 for(let i=0;i<6;i++){
  const email=`stage08-security-${run}-${i}@rantelio.invalid`,password=randomBytes(24).toString('hex');
  const r=await trusted.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{rantelio_stage_0_8_synthetic:true,rantelio_stage_1_6_synthetic:true,invocation:run},user_metadata:{display_name:`Fictional Stage08 Privacy ${i}`}});assert.ok(r.data.user&&!r.error,'Supported synthetic Auth creation');
  users.push({id:r.data.user.id,email,password,client:sdk(),session:'',claims:{},token:''});
  assert.ok(!(await users[i]!.client.auth.signInWithPassword({email,password})).error,'Synthetic password sign-in');await refreshIdentity(i);
 }
 for(const i of [1,2]){const r=await users[i]!.client.rpc('begin_business_onboarding',{business_name:`Fictional Stage08 Security ${run}`,category:'20000000-0000-4000-8000-000000000001'});assert.ok(!r.error&&r.data,'Owned tenant onboarding');businesses.push(r.data);await db.query('update public.businesses set slug=$2 where id=$1',[r.data,`stage08-security-${run}-${i}`]);}
 const business=businesses[0]!,other=businesses[1]!;
 const publication=async(published:boolean)=>{
  if(!published){const r=await users[1]!.client.rpc('unpublish_business',{business});assert.ok(!r.error,'Owned canonical unpublication');return;}
  const requested=await users[1]!.client.rpc('request_business_publication',{business});assert.ok(!requested.error,'Owned canonical publication request');
  const approved=await users[0]!.client.rpc('admin_console',{payload:{operation:'businessAction',expectedActorId:users[0]!.id,id:business,action:'approve',expectedState:'pending',reason:'Synthetic reviewed media and complete owned inventory',requestId:randomUUID()}});assert.ok(!approved.error,'AAL2 canonical publication/media approval');
 };

 phase='auth lock waits';
 if(!browserOnly&&!lateOnly)await assertAuthLockWaits(config,{ownerId:users[1]!.id,ownerSession:users[1]!.session,recipientId:users[5]!.id,recipientSession:users[5]!.session,businessId:business,categoryId:'20000000-0000-4000-8000-000000000001'},check);
 phase='inventory';
 for(const b of businesses)await db.query("update public.businesses set status='published',slug=$2,description='Fictional synthetic privacy acceptance',public_contact='{\"phone\":\"+35700000000\"}' where id=$1",[b,`stage08-security-${run}-${b.slice(0,8)}`]);
 const location=(await db.query("insert into public.locations(business_id,address,city,district) values($1,'Fictional privacy street','Limassol','Limassol') returning id",[business])).rows[0].id as string;
 const service=(await db.query("insert into public.services(business_id,category_id,name,price_cents,duration_minutes) values($1,'20000000-0000-4000-8000-000000000001','Fictional security service',1500,30) returning id",[business])).rows[0].id as string;
 const staff=(await db.query("insert into public.staff(business_id,public_name) values($1,'Fictional privacy provider') returning id",[business])).rows[0].id as string;
 for(const [table,a,b] of [['service_locations',service,location],['staff_locations',staff,location],['staff_services',staff,service]] as const){const cols=table==='service_locations'?'service_id,location_id':table==='staff_locations'?'staff_id,location_id':'staff_id,service_id';await db.query(`insert into public.${table}(business_id,${cols}) values($1,$2,$3)`,[business,a,b]);}
 await db.query("insert into public.location_hours(business_id,location_id,weekday,local_start,local_end) select $1,$2,d,'00:00','24:00' from generate_series(0,6)d",[business,location]);
 await db.query("insert into public.staff_hours(business_id,staff_id,location_id,weekday,local_start,local_end) select $1,$2,$3,d,'00:00','24:00' from generate_series(0,6)d",[business,staff,location]);
 const otherLocation=(await db.query("insert into public.locations(business_id,address,city,district) values($1,'Fictional second street','Limassol','Limassol') returning id",[other])).rows[0].id as string;
 const otherService=(await db.query("insert into public.services(business_id,category_id,name,price_cents,duration_minutes) values($1,'20000000-0000-4000-8000-000000000001','Fictional second service',1500,30) returning id",[other])).rows[0].id as string;
 const otherStaff=(await db.query("insert into public.staff(business_id,public_name) values($1,'Fictional second provider') returning id",[other])).rows[0].id as string;
 await db.query('insert into public.service_locations(business_id,service_id,location_id) values($1,$2,$3)',[other,otherService,otherLocation]);
 await db.query('insert into public.staff_locations(business_id,staff_id,location_id) values($1,$2,$3)',[other,otherStaff,otherLocation]);
 await db.query('insert into public.staff_services(business_id,staff_id,service_id) values($1,$2,$3)',[other,otherStaff,otherService]);
 await db.query("insert into public.location_hours(business_id,location_id,weekday,local_start,local_end) select $1,$2,d,'00:00','24:00' from generate_series(0,6)d",[other,otherLocation]);
 await db.query("insert into public.staff_hours(business_id,staff_id,location_id,weekday,local_start,local_end) select $1,$2,$3,d,'00:00','24:00' from generate_series(0,6)d",[other,otherStaff,otherLocation]);
 phase='authorization and MFA';
 check(!!(await sdk().rpc('privacy_account',{payload:{operation:'requests',expectedActorId:users[3]!.id}})).error,'Anonymous privacy access denied');
 for(const i of [1,2,3,4,5])check(!!(await users[i]!.client.rpc('privacy_admin',{payload:{operation:'queue',expectedActorId:users[i]!.id}})).error,'Ordinary and tenant roles denied privacy administration');
 await users[3]!.client.auth.updateUser({data:{platform_admin:true,role:'admin'}});check(!!(await users[3]!.client.rpc('privacy_admin',{payload:{operation:'queue',expectedActorId:users[3]!.id}})).error,'Editable claims cannot self-provision an administrator');
 await db.query('insert into private.platform_admins(user_id,provisioned_by) values($1,$2)',[users[0]!.id,`Synthetic invocation ${run}`]);
 check(!!(await admin({operation:'queue'})).error,'Active admin at AAL1 cannot process privacy');
 const enrollment=await users[0]!.client.auth.mfa.enroll({factorType:'totp',friendlyName:`Synthetic privacy ${run}`});assert.ok(enrollment.data&&!enrollment.error,'Actual TOTP enrollment');
 assert.ok(!(await users[0]!.client.auth.mfa.challengeAndVerify({factorId:enrollment.data.id,code:totp(enrollment.data.totp.secret)})).error,'Actual TOTP challenge');await refreshIdentity(0);
 check(!((await admin({operation:'queue'})).error),'Active AAL2 with verified factor can see routing queue');
 check(!!(await admin({operation:null,requestId:randomUUID(),expectedState:'approved',reason:'Synthetic null validation',correlationId:randomUUID(),confirmation:true})).error,'Direct null administrative operation cannot initiate deletion');
 if(browserOnly||lateOnly){
  const focusedDeletion=await request(4,'deletion');await approve(focusedDeletion);
  if(lateOnly)await lateAuthorizationAcceptance(focusedDeletion);
  else {phase='actual hosted browser';await privacyBrowserAcceptance({users,businessId:business,otherBusinessId:other,otherDeletion:focusedDeletion,url,key:e.SUPABASE_DEV_PUBLISHABLE_KEY!,secret:e.SUPABASE_DEV_SECRET_KEY!,code:()=>totp(enrollment.data.totp.secret),requests:async(i:number)=>(await db.query('select id,kind from public.customer_requests where user_id=$1 order by created_at desc',[users[i]!.id])).rows as {id:string;kind:string}[],approve,publication,check});}
  console.log(`Stage1.6 focused ${lateOnly?'late authorization':'actual browser'} acceptance: ${passed} checks passed`);
 }else{
 const completed=(await db.query("insert into public.appointments(business_id,location_id,service_id,staff_id,customer_user_id,status,source,starts_at,ends_at,occupied_from,occupied_until,price_cents_snapshot,duration_minutes_snapshot,buffer_before_minutes_snapshot,buffer_after_minutes_snapshot,service_name_snapshot,policy_snapshot,created_by) values($1,$2,$3,$4,$5,'completed','web',statement_timestamp()-interval '2 days',statement_timestamp()-interval '2 days'+interval '30 minutes',statement_timestamp()-interval '2 days',statement_timestamp()-interval '2 days'+interval '30 minutes',1500,30,0,0,'Fictional security service','{\"leadMinutes\":60,\"horizonDays\":60,\"slotStepMinutes\":15,\"cancellationCutoffMinutes\":1440,\"policyVersion\":0}',$5) returning id",[business,location,service,staff,users[3]!.id])).rows[0].id as string;
 assert.ok(!(await users[3]!.client.rpc('customer_account',{payload:{operation:'review',expectedActorId:users[3]!.id,appointmentId:completed,rating:4,body:'Synthetic <img src=x onerror="globalThis.rantelioXss=true"> review'}})).error,'Synthetic completed-appointment review');
 phase='privacy ownership and exports';
 await db.query("insert into public.appointment_events(business_id,appointment_id,actor_id,event,version,new_state) values($1,$2,$3,'created',1,'{}')",[business,completed,users[3]!.id]);
 const historyOutbox=(await db.query("insert into private.notification_outbox(business_id,appointment_id,event_version,recipient,audience,kind,scheduled_at,status,dedupe_key) values($1,$2,1,$3,'customer','created',clock_timestamp(),'sent',$4) returning id",[business,completed,users[3]!.id,`stage16-${run}-history`])).rows[0].id as string;
 await db.query("insert into public.notifications(outbox_id,user_id,business_id,appointment_id,audience,kind) values($1,$2,$3,$4,'customer','created')",[historyOutbox,users[3]!.id,business,completed]);
 await db.query("insert into public.business_members(business_id,user_id,role,status) values($1,$2,'staff','inactive')",[business,users[3]!.id]);
 assert.ok(!(await users[1]!.client.rpc('create_business_invitation',{business,recipient:users[3]!.email,requested_role:'staff'})).error,'Owned invitation without external email');
 const retry=randomUUID(),submission={operation:'submit',kind:'export',retryKey:retry,confirmation:true,policyVersion:'2026-12-05'};
 check(!!(await account(3,{...submission,confirmation:false})).error,'Sensitive request needs explicit confirmation');
 check(!!(await account(3,{...submission,targetUserId:users[4]!.id})).error,'Arbitrary target user identifiers rejected');
 const exportId=privacyAcceptedSchema.parse(await good(3,submission)).requestId!;
 check(privacyAcceptedSchema.parse(await good(3,submission)).requestId===exportId,'Request retry is idempotent');
 check(!!(await account(4,{operation:'export',requestId:exportId,category:'profile',offset:0})).error,'Other account cannot retrieve an export');
 check(!!(await account(3,{operation:'export',requestId:exportId,category:'profile',offset:0})).error,'Unreviewed export is unavailable');
 check(!!(await admin(review(exportId,'received','approve'))).error,'Approval requires intermediate review');
 await approve(exportId);
 check(!!(await admin(review(exportId,'received','refuse'))).error,'Stale reviewed state cannot be overwritten');
 const preference={operation:'saveProfile',expectedActorId:users[3]!.id,displayName:'Fictional private Alpha',locale:'en',preferences:{appearance:'system',city:'Limassol',emailNotifications:true,pushNotifications:false}};
 assert.ok(!(await users[3]!.client.rpc('customer_account',{payload:preference})).error,'Owned profile update');
 assert.ok(!(await users[3]!.client.rpc('customer_account',{payload:{...preference,preferences:{...preference.preferences,emailNotifications:false}}})).error,'Notification preference withdrawal');
 check(Number((await db.query("select count(*) from private.consent_history where user_id=$1 and purpose='email_notifications'",[users[3]!.id])).rows[0].count)===2,'Consent history records independent opt-in and withdrawal');
 assert.ok(!(await users[3]!.client.rpc('customer_account',{payload:{operation:'favorite',expectedActorId:users[3]!.id,businessId:business,saved:true}})).error,'Owned favorite');
 const categories=['profile','consents','bookings','reviews','favorites','notifications','requests','memberships','invitations','usage'];
 for(const category of categories){const page=privacyExportPageSchema.parse(await good(3,{operation:'export',requestId:exportId,category,offset:0}));const text=JSON.stringify(page);check(page.category===category&&page.rows.length>0&&!text.includes(users[4]!.email)&&!text.includes('access_token')&&!text.includes('refresh_token')&&!text.includes('actor_session'),'Populated scoped export category '+category+' excludes credentials and unrelated records');}
 const ownPage=privacyExportPageSchema.parse(await good(3,{operation:'export',requestId:exportId,category:'profile',offset:0}));check(JSON.stringify(ownPage).includes(users[3]!.email),'Export includes requesting account contact data');
 await good(3,{operation:'completeExport',requestId:exportId});check(privacyRequestPageSchema.parse(await good(3,{operation:'requests',offset:0})).requests.some(r=>r.id===exportId&&r.state==='completed'),'Export completion is owner acknowledged');
 await db.query("update private.privacy_workflows set download_until=clock_timestamp()-interval '1 second' where request_id=$1",[exportId]);
 check((await account(3,{operation:'export',requestId:exportId,category:'profile',offset:0})).error?.message==='EXPORT_EXPIRED','Export download expires server-side');
 const refusal=await request(3,'data_access');await goodAdmin(review(refusal,'received','refuse'));check(privacyRequestPageSchema.parse(await good(3,{operation:'requests'})).requests.some(r=>r.id===refusal&&r.state==='refused'&&!!r.reason),'Reviewed refusal exposes the documented owner-facing reason');

 phase='tenant and API negatives';
 check((await users[1]!.client.from('businesses').select('id').eq('id',other)).data?.length===0,'Direct table access cannot cross tenants');
 check(!!(await users[1]!.client.rpc('business_insights',{payload:{operation:'customers',businessId:other,expectedActorId:users[1]!.id,limit:20,offset:0,search:''}})).error,'Forged tenant insights RPC denied');
 check((await users[3]!.client.from('profiles').select('id').eq('id',users[4]!.id)).data?.length===0,'Direct profile reads are actor-only');
 check(!!(await users[3]!.client.from('appointments').insert({} as never)).error,'Direct booking table mutation denied');
 const privateSchema=await fetch(url+'/rest/v1/privacy_workflows?select=request_id',{headers:{apikey:e.SUPABASE_DEV_PUBLISHABLE_KEY!,Authorization:`Bearer ${users[3]!.token}`,'Accept-Profile':'private'}});
 check(!privateSchema.ok,'Private schema cannot be selected through the Data API');
 check(!!(await users[3]!.client.storage.from('business-media').upload(`${business}/${randomUUID()}.svg`,new Blob(['<svg onload="alert(1)"></svg>'],{type:'image/svg+xml'}))).error,'Direct storage upload cannot bypass decoded image server boundary');
 check(!!(await sdk().storage.from('business-media').upload(`${business}/${randomUUID()}.html`,new Blob(['<script>alert(1)</script>'],{type:'text/html'}))).error,'Anonymous executable upload denied');
 const oldContext=new pg.Client(config);await oldContext.connect();try{await oldContext.query('begin');await oldContext.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({...users[3]!.claims,amr:[{method:'password',timestamp:Math.floor(Date.now()/1000)-3600}]})]);await oldContext.query('set local role authenticated');let code='';try{await oldContext.query('select public.privacy_account($1)',[{...submission,retryKey:randomUUID(),expectedActorId:users[3]!.id}]);}catch(error){code=(error as Error).message;}check(code==='RECENT_AUTH_REQUIRED','A retained live session with old authentication cannot submit a sensitive request');}finally{await oldContext.query('rollback');await oldContext.end();}
 await db.query("insert into public.business_members(business_id,user_id,role) values($1,$2,'manager')",[business,users[5]!.id]);
 const insights={operation:'customers',expectedActorId:users[5]!.id,businessId:business,search:'',limit:20,offset:0};
 const managementBefore=await users[5]!.client.rpc('business_insights',{payload:insights});check(!managementBefore.error,'Live manager can read own tenant directory');
 await db.query("update public.business_members set role='staff' where business_id=$1 and user_id=$2",[business,users[5]!.id]);check(!!(await users[5]!.client.rpc('business_insights',{payload:insights})).error,'Retained manager token loses access after live role downgrade');
 await db.query('delete from public.business_members where business_id=$1 and user_id=$2',[business,users[5]!.id]);
 assert.ok(!(await trusted.auth.admin.updateUserById(users[5]!.id,{ban_duration:'1h'})).error,'Synthetic suspension');check(!!(await users[5]!.client.rpc('get_my_access')).error,'Retained token denied after account suspension');assert.ok(!(await trusted.auth.admin.updateUserById(users[5]!.id,{ban_duration:'none'})).error,'Synthetic restoration');
 const retained=users[5]!.token;assert.ok(!(await users[5]!.client.auth.signOut({scope:'global'})).error,'Supported synthetic session revocation');
 const revoked=await fetch(url+'/rest/v1/rpc/get_my_access',{method:'POST',headers:{apikey:e.SUPABASE_DEV_PUBLISHABLE_KEY!,Authorization:`Bearer ${retained}`,'Content-Type':'application/json'},body:'{}'});check(!revoked.ok,'Revoked session token cannot call direct RPC while JWT is retained');
 phase='owned history and deletion concurrency';
 const deletionId=await request(3,'deletion');await approve(deletionId);
 const otherDeletion=await request(4,'deletion');await approve(otherDeletion);
 const start=new Date();start.setUTCDate(start.getUTCDate()+2);start.setUTCHours(10,0,0,0);
 const booking={serviceId:service,locationId:location,staffId:staff,startsAt:start.toISOString(),expectedPriceCents:1500,idempotencyKey:randomUUID(),source:'web'};
 const secondBooking={...booking,serviceId:otherService,locationId:otherLocation,staffId:otherStaff,idempotencyKey:randomUUID()};
 async function waitBlocked(pid:number){for(let n=0;n<100;n++){if((await db.query('select 1 from pg_locks where pid=$1 and not granted',[pid])).rowCount)return;await delay(25);}throw Error('Expected actual profile lock waiter was not observed');}
 const locker=new pg.Client(config),caller=new pg.Client(config);await locker.connect();await caller.connect();
 try{
  const callerPid=Number((await caller.query('select pg_backend_pid() pid')).rows[0].pid);
  await locker.query('begin');await claims(locker,4);const committedBooking=await locker.query('select public.create_booking($1) result',[booking]);assert.ok(committedBooking.rows[0].result,'Owned booking transaction');
  await caller.query('begin');await claims(caller,0);const blockedDeletion=caller.query('select public.privacy_admin($1)',[{...execute(otherDeletion),expectedActorId:users[0]!.id}]).then(()=>'',error=>(error as Error).message);
  await waitBlocked(callerPid);check(true,'Deletion waits behind an actual first-booking profile lock');await locker.query('commit');check(await blockedDeletion==='OPERATIONAL_RESPONSIBILITIES','Booking committed first blocks reviewed deletion without cancelling it');await caller.query('rollback');
  const ap=(await db.query("select id,version from public.appointments where customer_user_id=$1 and status='confirmed'",[users[4]!.id])).rows[0];
  assert.ok(!(await users[4]!.client.rpc('cancel_booking',{payload:{id:ap.id,expectedVersion:ap.version,reason:'Synthetic customer cancellation after race',idempotencyKey:randomUUID()}})).error,'Explicit customer cancellation resolves test responsibility');
  await locker.query('begin');await locker.query('select id from public.profiles where id=$1 for update',[users[3]!.id]);
  await caller.query('begin');await claims(caller,3);const blockedBooking=caller.query('select public.create_booking($1)',[secondBooking]).then(()=>'',error=>(error as Error).message);
  await waitBlocked(callerPid);check(true,'First association in an unrelated tenant waits behind the deletion profile fence');
  await claims(locker,0);const prepared=(await locker.query('select public.privacy_admin($1) result',[{...execute(deletionId),expectedActorId:users[0]!.id}])).rows[0].result;assert.ok(prepared.executionId,'Reviewed deletion fence created');await locker.query('commit');
  check(await blockedBooking==='UNAUTHENTICATED','Booking rechecks deletion fence after profile wait and cannot commit');await caller.query('rollback');
 }finally{await locker.query('rollback').catch(()=>undefined);await caller.query('rollback').catch(()=>undefined);await locker.end();await caller.end();}
 phase='deletion retry and accounting';
 check(!!(await account(3,{operation:'requests'})).error,'Retained customer token is denied immediately after deletion fencing');
 const ownerDeletion=await request(1,'deletion');await approve(ownerDeletion);check((await admin(execute(ownerDeletion))).error?.message==='OPERATIONAL_RESPONSIBILITIES','Business ownership blocks deletion without orphaning or transferring the business');
 const prepared=await goodAdmin(execute(deletionId,'executing')) as {executionId:string;targetUserId:string};check(prepared.targetUserId===users[3]!.id,'Deletion target is derived from the reviewed request');
 const pending=await trusted.rpc('finish_privacy_deletion',{request:deletionId,execution:prepared.executionId});check(pending.error?.message==='AUTH_DELETION_PENDING','SQL finalization refuses incomplete Auth erasure and stays recoverable');
 check(!!(await users[4]!.client.rpc('finish_privacy_deletion',{request:deletionId,execution:prepared.executionId})).error,'Ordinary client cannot execute the service-only finalizer');
 const ledgerId=randomUUID();ledgerIds.push(ledgerId);await db.query("insert into private.ai_requests(request_id,actor,actor_session,reserved_microeur,outcome) values($1,$2,$3,1,'unavailable')",[ledgerId,users[3]!.id,users[3]!.session]);
 const ledgerBefore=(await db.query('select to_jsonb(r) row from private.ai_requests r where request_id=$1',[ledgerId])).rows;
 check(!!(await trusted.auth.admin.deleteUser(users[3]!.id,false)).error,'Hard Auth deletion cannot cascade into retained accounting or history');
 assert.ok(!(await trusted.auth.admin.deleteUser(users[3]!.id,true)).error,'Supported synthetic Auth SOFT deletion');
 check(JSON.stringify((await db.query('select to_jsonb(r) row from private.ai_requests r where request_id=$1',[ledgerId])).rows)===JSON.stringify(ledgerBefore),'Auth soft deletion preserves the complete accounting fixture row');
 await db.query('begin');try{const finish=await db.query('select public.finish_privacy_deletion($1,$2) result',[deletionId,prepared.executionId]);check(finish.rows[0].result.state==='completed','SQL finalization can run after Auth success');}finally{await db.query('rollback');}
 check((await db.query('select state from private.privacy_deletions where request_id=$1',[deletionId])).rows[0].state==='executing','Simulated SQL rollback after Auth success preserves a retryable executing state');
 const finish=await trusted.rpc('finish_privacy_deletion',{request:deletionId,execution:prepared.executionId});check(!finish.error&&privacyAcceptedSchema.parse(finish.data).state==='completed','Retry safely finalizes an Auth-success/SQL-failure deletion');
 check(!(await trusted.rpc('finish_privacy_deletion',{request:deletionId,execution:prepared.executionId})).error,'Completed finalization is idempotent');
 const tombstone=(await db.query('select display_name,phone,preferences from public.profiles where id=$1',[users[3]!.id])).rows[0];check(tombstone.display_name==='Deleted account'&&tombstone.phone===null&&JSON.stringify(tombstone.preferences)==='{}','Profile identifiers and optional preferences are erased');
 check(Number((await db.query('select count(*) from public.favorites where user_id=$1',[users[3]!.id])).rows[0].count)===0,'Owned optional favorites removed');
 const erasedReview=(await db.query('select body,status from public.reviews where appointment_id=$1',[completed])).rows[0];check(erasedReview.body===''&&erasedReview.status==='removed','Author review text erased without altering other customers reviews');
 check((await db.query('select status from public.appointments where id=$1',[completed])).rows[0].status==='completed','Historical booking remains intact after pseudonymization');
 check(Number((await db.query('select count(*) from auth.sessions where user_id=$1',[users[3]!.id])).rows[0].count)===0,'Deleted account has no remaining Auth sessions');
 const loginAgain=await sdk().auth.signInWithPassword({email:users[3]!.email,password:users[3]!.password});check(!!loginAgain.error,'Soft-deleted account cannot authenticate again');
 phase='retention, quotas and MFA removal';
 check(!(await admin({operation:'retentionDryRun'})).error,'AAL2 administrator can inspect bounded retention counts');
 check((await trusted.rpc('run_privacy_retention',{subject:users[3]!.id,policy_revision:'unapproved',execution:randomUUID(),dry_run:false})).error?.message==='POLICY_VIOLATION','Unapproved destructive retention remains disabled on hosted project');
 const dry=await trusted.rpc('run_privacy_retention',{subject:users[3]!.id,policy_revision:'proposal-only',execution:randomUUID(),dry_run:true});check(!dry.error,'Scoped retention dry run is auditable for a completed deletion');
 // Isolated rollback proves execution bounds/idempotency; policy is never enabled persistently.
 await db.query('begin');try{await db.query("update private.privacy_retention_settings set enabled=true,approved_policy_revision='synthetic-rollback-only'");await db.query("update private.abuse_windows set expires_at=clock_timestamp()-interval '1 second' where subject=$1",[users[3]!.id]);const execution=randomUUID();const a=(await db.query('select public.run_privacy_retention($1,$2,$3,false) result',[users[3]!.id,'synthetic-rollback-only',execution])).rows[0].result;const b=(await db.query('select public.run_privacy_retention($1,$2,$3,false) result',[users[3]!.id,'synthetic-rollback-only',execution])).rows[0].result;check(a.affected<=500&&JSON.stringify(a)===JSON.stringify(b),'Retention execution is bounded, actor-scoped and idempotent inside rollback');}finally{await db.query('rollback');}
 check(!(await db.query('select enabled from private.privacy_retention_settings')).rows[0].enabled,'Destructive retention is still disabled after rollback test');
 const concurrent=await Promise.all(Array.from({length:8},()=>account(4,{operation:'submit',kind:'data_access',retryKey:randomUUID(),confirmation:true,policyVersion:'2026-12-05'})));
 check(concurrent.filter(r=>!r.error).length===4&&concurrent.filter(r=>r.error?.message==='RATE_LIMITED').length===4,'Concurrent direct RPC requests atomically enforce the five-per-day owner quota');
 if(process.argv.includes('--browser')){
  phase='actual hosted browser';
  await privacyBrowserAcceptance({users,businessId:business,otherBusinessId:other,otherDeletion,url,key:e.SUPABASE_DEV_PUBLISHABLE_KEY!,secret:e.SUPABASE_DEV_SECRET_KEY!,code:()=>totp(enrollment.data.totp.secret),
   requests:async(i:number)=>(await db.query('select id,kind from public.customer_requests where user_id=$1 order by created_at desc',[users[i]!.id])).rows as {id:string;kind:string}[],
   approve,publication,check});
 }
 await users[0]!.client.auth.mfa.unenroll({factorId:enrollment.data.id});check(!!(await admin({operation:'queue'})).error,'Retained AAL2 token cannot process privacy after verified MFA factor removal');
 const flags=(await db.query('select enabled,daily_budget_microeur from private.ai_settings')).rows[0];check(!flags.enabled&&Number(flags.daily_budget_microeur)===0,'AI remains disabled with budget zero');
 console.log(`Stage1.6 actual hosted acceptance: ${passed} checks passed`);
 }
}catch(error){console.error(`Stage1.6 hosted acceptance failed in ${phase}: ${error instanceof Error?error.message:'unknown'}`);process.exitCode=1;}
finally{
 try{await cleanup();}catch(error){console.error(`Invocation-owned cleanup failed: ${error instanceof Error?error.message:'unknown'}`);process.exitCode=1;}
 await db.end();
}
