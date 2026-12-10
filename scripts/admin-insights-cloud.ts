/** Actual authorized development acceptance; all writes target invocation-owned fixtures. */
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHmac} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import console from 'node:console';
import process from 'node:process';
import pg from 'pg';
import {createClient} from '@supabase/supabase-js';
import type {Database,Json} from '../packages/contracts/src/database.types.ts';
import {adminPageSchema,adminDashboardSchema,insightsMetricsSchema,customerDirectorySchema,customerHistorySchema} from '../packages/contracts/src/admin-insights.ts';
import {publicReviewPageSchema} from '../packages/contracts/src/customer-account.ts';
import {developmentCredentials,validateDatabaseUrl,assertSyntheticDatabase} from './db-cloud.ts';
import {adminInsightsBrowser} from './admin-insights-browser.ts';
import {cleanupOwnedAuxiliary} from './stage17-fixture-cleanup.ts';
const e=developmentCredentials(),ref='pdraombytacqqseueuvf',url=`https://${ref}.supabase.co`;assert.equal(e.SUPABASE_DEV_URL,url);
const config={connectionString:validateDatabaseUrl(e.SUPABASE_DEV_DATABASE_URL!,ref),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')},statement_timeout:20000,lock_timeout:10000};
const db=new pg.Client(config);const sdk=()=>createClient<Database>(url,e.SUPABASE_DEV_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const trusted=createClient<Database>(url,e.SUPABASE_DEV_SECRET_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
const run=randomBytes(6).toString('hex');const users:{id:string;email:string;password:string;client:ReturnType<typeof sdk>}[]=[];const businesses:string[]=[];let passed=0;
const check=(v:unknown,label:string)=>{assert.ok(v,label);console.log(`ok ${++passed} - ${label}`);};
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Nicosia',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const at=(n:number,h=10)=>{const t=new Date(`${today}T00:00:00Z`);t.setUTCDate(t.getUTCDate()+n);t.setUTCHours(h);return t.toISOString();};
function totp(secret:string){let bits='';for(const ch of secret.replace(/=/g,'').toUpperCase())bits+='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(ch).toString(2).padStart(5,'0');const bytes=Buffer.from((bits.match(/.{8}/g)??[]).map(b=>parseInt(b,2)));const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));const h=createHmac('sha1',bytes).update(counter).digest();const p=h[h.length-1]!&15;return ((h.readUInt32BE(p)&0x7fffffff)%1000000).toString().padStart(6,'0');}
const adminCall=(i:number,q:Record<string,unknown>)=>users[i]!.client.rpc('admin_console',{payload:{expectedActorId:users[i]!.id,...q} as Json});
const insightsCall=(i:number,q:Record<string,unknown>)=>users[i]!.client.rpc('business_insights',{payload:{expectedActorId:users[i]!.id,...q} as Json});
async function good(i:number,q:Record<string,unknown>){const r=await adminCall(i,q);assert.equal(r.error,null,r.error?.message);return r.data;}
const action=(id:string,action:string,expectedState:string,extra:Record<string,unknown>={})=>({operation:'businessAction',id,action,expectedState,reason:'Synthetic acceptance: reviewed eligibility and policy',requestId:randomUUID(),...extra});
async function snapshot(){return (await db.query("select (select jsonb_agg(to_jsonb(s)) from private.ai_settings s) ai,(select jsonb_agg(to_jsonb(r) order by request_id) from private.ai_requests r) ledger,(select jsonb_agg(to_jsonb(n)) from private.notification_settings n) notifications")).rows;}
let preserved:unknown;let phase='setup';
try{
 await db.connect();await assertSyntheticDatabase(db);preserved=await snapshot();
 for(let i=0;i<6;i++){
  const email=`stage08-admin-${run}-${i}@rantelio.invalid`,password=randomBytes(24).toString('hex');
  const u=await trusted.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{rantelio_stage_0_8_synthetic:true},user_metadata:{display_name:`Fictional Stage08 Administration ${i}`}});assert.ok(u.data.user&&!u.error);
  const user={id:u.data.user.id,email,password,client:sdk()};users.push(user);assert.equal((await user.client.auth.signInWithPassword({email,password})).error,null);
 }
 const admin=users[0]!,owner=users[1]!,customer=users[2]!,outsider=users[3]!,staffUser=users[4]!,manager=users[5]!;
 for(const i of [1,3]){const r=await users[i]!.client.rpc('begin_business_onboarding',{business_name:`Fictional Stage08 Admin ${run}`,category:'20000000-0000-4000-8000-000000000001'});assert.equal(r.error,null);assert.ok(r.data);businesses.push(r.data);await db.query("update public.businesses set slug=$2,description='Fictional complete synthetic acceptance profile',public_contact='{\"phone\":\"+35700000000\"}' where id=$1",[r.data,`stage08-admin-${run}-${i}`]);}
 const business=businesses[0]!,other=businesses[1]!;
 const location=(await db.query("insert into public.locations(business_id,address,city,district) values($1,'Fictional appointment street','Limassol','Limassol') returning id",[business])).rows[0].id as string;
 const service=(await db.query("insert into public.services(business_id,category_id,name,price_cents,duration_minutes) values($1,'20000000-0000-4000-8000-000000000001','Fictional insight service',1500,30) returning id",[business])).rows[0].id as string;
 const staff=(await db.query("insert into public.staff(business_id,public_name,user_id) values($1,'Fictional provider',$2) returning id",[business,staffUser.id])).rows[0].id as string;
 await db.query("insert into public.business_members(business_id,user_id,role) values($1,$2,'staff'),($1,$3,'manager')",[business,staffUser.id,manager.id]);
 for(const [table,a,b] of [['service_locations',service,location],['staff_locations',staff,location],['staff_services',staff,service]] as const){const cols=table==='service_locations'?'service_id,location_id':table==='staff_locations'?'staff_id,location_id':'staff_id,service_id';await db.query(`insert into public.${table}(business_id,${cols}) values($1,$2,$3)`,[business,a,b]);}
 await db.query("insert into public.location_hours(business_id,location_id,weekday,local_start,local_end) select $1,$2,d,'00:00','24:00' from generate_series(0,6)d",[business,location]);
 await db.query("insert into public.staff_hours(business_id,staff_id,location_id,weekday,local_start,local_end) select $1,$2,$3,d,'00:00','24:00' from generate_series(0,6)d",[business,staff,location]);
 phase='authorization/MFA';
 check(!!(await sdk().rpc('admin_console',{payload:{operation:'access',expectedActorId:customer.id}})).error,'Guest admin denial');
 for(const i of [1,2,3,4,5])check(!!(await adminCall(i,{operation:'access'})).error,'Ordinary customer/business role cannot access administration');
 await customer.client.auth.updateUser({data:{role:'admin',platform_admin:true}});check(!!(await adminCall(2,{operation:'access'})).error,'Editable metadata cannot escalate privileges');
 check(!!(await customer.client.schema('public').from('platform_admins' as never).insert({user_id:customer.id} as never)).error,'Client cannot provision admin membership');
 await db.query("insert into private.platform_admins(user_id,provisioned_by) values($1,$2)",[admin.id,`Synthetic invocation ${run}`]);
 check((await good(0,{operation:'access'}) as {assured:boolean}).assured===false,'Synthetic active admin can access MFA setup at AAL1');
 check(!!(await adminCall(0,{operation:'dashboard',dateFrom:today,dateTo:today})).error,'AAL1 admin denied privileged reads');
 const enrolled=await admin.client.auth.mfa.enroll({factorType:'totp',friendlyName:`Synthetic ${run}`});assert.ok(enrolled.data&&!enrolled.error);
 const verified=await admin.client.auth.mfa.challengeAndVerify({factorId:enrolled.data.id,code:totp(enrolled.data.totp.secret)});assert.equal(verified.error,null,verified.error?.message);
 check((await good(0,{operation:'access'}) as {assured:boolean}).assured,'Actual TOTP enrollment/challenge transitions to AAL2');
 const aal2Token=verified.data.access_token;
 await db.query('update private.platform_admins set active=false where user_id=$1',[admin.id]);check(!!(await adminCall(0,{operation:'dashboard',dateFrom:today,dateTo:today})).error,'Inactive admin denied with valid AAL2 JWT');await db.query('update private.platform_admins set active=true where user_id=$1',[admin.id]);
 phase='publication';
 const requested=await owner.client.rpc('request_business_publication',{business});assert.equal(requested.error,null,requested.error?.message);
 check(!!(await adminCall(0,action(business,'approve','pending',{reason:' '}))).error,'Blank moderation reason rejected');
 check(!!(await adminCall(0,action(business,'approve','draft'))).error,'Stale reviewed status rejected');
 await good(0,action(business,'approve','pending'));check((await db.query('select status from public.businesses where id=$1',[business])).rows[0].status==='published','Eligible pending business approved');
 check(!!(await adminCall(0,action(business,'approve','published'))).error,'Invalid publication transition rejected');
 await db.query("update public.businesses set status='pending' where id=$1",[other]);check(!!(await adminCall(0,action(other,'approve','pending'))).error,'Incomplete service/location/staff/schedule cannot publish');await good(0,action(other,'reject','pending'));
 // A duplicate correlation fails after the tentative mutation and rolls back state + evidence.
 const duplicate=randomUUID();await good(0,action(business,'unpublish','published',{requestId:duplicate}));
 check(!!(await adminCall(0,action(business,'suspend','draft',{requestId:duplicate}))).error,'Duplicate audit correlation rejects complete mutation');
 check((await db.query('select status from public.businesses where id=$1',[business])).rows[0].status==='draft','Audit failure rolls back business state');
 assert.equal((await owner.client.rpc('request_business_publication',{business})).error,null);await good(0,action(business,'approve','pending'));
 const inventory=await customer.client.rpc('get_booking_inventory',{business});assert.equal(inventory.error,null);
 const booking={serviceId:service,locationId:location,staffId:staff,startsAt:at(2),expectedPriceCents:1500,source:'mobile',idempotencyKey:`admin-${run}-booking`};
 const created=await customer.client.rpc('create_booking',{payload:booking});assert.equal(created.error,null,created.error?.message);const appointment=(created.data as {id:string}).id;
 await good(0,action(business,'suspend','published'));
 check(!!(await customer.client.rpc('create_booking',{payload:{...booking,startsAt:at(3),idempotencyKey:`admin-${run}-denied`}})).error,'Suspension blocks new public bookings');
 const existing=await customer.client.rpc('get_customer_appointments',{filters:{id:appointment,expectedActorId:customer.id}});assert.equal(existing.error,null);check(JSON.stringify(existing.data).includes(appointment),'Existing booking remains accessible after suspension');
 await good(0,action(business,'restore','suspended'));check((await db.query('select status from public.businesses where id=$1',[business])).rows[0].status==='pending','Reviewed restore returns eligible business to pending');await good(0,action(business,'approve','pending'));
 phase='metrics/directory';
 const past=at(-1);const appointmentIds:string[]=[];
 for(const [i,status] of ['completed','cancelled','no_show','confirmed'].entries()){
  const r=await db.query("insert into public.appointments(business_id,location_id,service_id,staff_id,customer_user_id,source,status,starts_at,ends_at,occupied_from,occupied_until,price_cents_snapshot,duration_minutes_snapshot,buffer_before_minutes_snapshot,buffer_after_minutes_snapshot,service_name_snapshot,policy_snapshot,created_by,cancelled_by,cancelled_at) values($1,$2,$3,$4,$5,'mobile',$6,$7::timestamptz+make_interval(hours=>$8),$7::timestamptz+make_interval(hours=>$8,mins=>30),$7::timestamptz+make_interval(hours=>$8),$7::timestamptz+make_interval(hours=>$8,mins=>30),1500,30,0,0,'Fictional insight service','{\"leadMinutes\":60,\"horizonDays\":60,\"slotStepMinutes\":15,\"cancellationCutoffMinutes\":1440,\"policyVersion\":0}',$5,case when $6='cancelled' then $5::uuid else null end,case when $6='cancelled' then clock_timestamp() else null end) returning id",[business,location,service,staff,customer.id,status,past,i]);appointmentIds.push(r.rows[0].id);
 }
 const dateFrom=past.slice(0,10),dateTo=at(2).slice(0,10),metricsQuery={operation:'metrics',businessId:business,dateFrom,dateTo};
 const metrics=insightsMetricsSchema.parse((await insightsCall(1,metricsQuery)).data);
 assert.deepEqual(metrics.summary,{total:5,confirmed:2,completed:1,cancelled:1,noShow:1,bookedValueCents:4500,completedValueCents:1500,cancellationRate:0.2,noShowRate:0.5});check(true,'Exact appointment lifecycle, EUR booked/completed values and rates');
 check(metrics.repeatCustomers===1&&metrics.customers===1&&metrics.repeatCustomerRate===1,'Exact repeat-customer statistics');
 check(metrics.services.length===1&&metrics.services[0]!.appointments===5&&metrics.trends.reduce((n,t)=>n+t.appointments,0)===5,'Exact service mix and local-day trends');
 check(metrics.utilization.rate===null&&metrics.utilization.reason==='historical_schedule_unavailable','Historical occupancy unavailable without schedule evidence');
 for(const i of [0,2,3,4])check(!!(await insightsCall(i,metricsQuery)).error,'Admin/customer/unrelated tenant/staff analytics denied');
 check(!(await insightsCall(5,metricsQuery)).error,'Active manager analytics authorized');
 check(!!(await insightsCall(1,{...metricsQuery,locationId:randomUUID()})).error,'Forged location filter denied');
 check(!!(await insightsCall(1,{...metricsQuery,staffId:randomUUID()})).error,'Forged staff filter denied');
 check(!!(await insightsCall(1,{...metricsQuery,dateTo:'2028-01-01'})).error,'Unbounded aggregate range denied');
 const directory=customerDirectorySchema.parse((await insightsCall(1,{operation:'customers',businessId:business})).data);check(directory.rows.length===1&&directory.rows[0]!.appointments===5&&directory.rows[0]!.repeat,'Directory is relationship scoped with exact counts');
 check(directory.rows[0]!.upcoming>=1,'Directory distinguishes upcoming confirmed appointments');
 check(!JSON.stringify(directory).includes(customer.email)&&!JSON.stringify(directory).includes('phone'),'Directory excludes account email/phone');
 const history=customerHistorySchema.parse((await insightsCall(1,{operation:'history',businessId:business,customerId:customer.id,limit:2})).data);check(history.rows.length===2&&history.nextOffset===2,'Customer history uses bounded pagination');
 check(!!(await insightsCall(1,{operation:'history',businessId:business,customerId:outsider.id})).error,'Unrelated customer history denied');
 check(!!(await insightsCall(4,{operation:'customers',businessId:business})).error,'Staff directory denied under existing role policy');
 const empty=insightsMetricsSchema.parse((await insightsCall(3,{...metricsQuery,businessId:other})).data);check(empty.summary.total===0&&empty.summary.cancellationRate===null&&empty.repeatCustomerRate===null,'Empty metrics preserve undefined denominators');
 const future=at(2).slice(0,10);const occupancy=insightsMetricsSchema.parse((await insightsCall(1,{...metricsQuery,dateFrom:future,dateTo:future})).data);check(occupancy.utilization.availableMinutes===1440&&occupancy.utilization.occupiedMinutes===30,'Current-schedule occupancy uses authoritative working intervals');
 await db.query("insert into public.closures(business_id,location_id,starts_at,ends_at) values($1,$2,$3,$3::timestamptz+interval '1 hour')",[business,location,at(2,15)]);
 await db.query("insert into public.staff_time_off(business_id,staff_id,starts_at,ends_at) values($1,$2,$3,$3::timestamptz+interval '1 hour')",[business,staff,at(2,16)]);
 const reduced=insightsMetricsSchema.parse((await insightsCall(1,{...metricsQuery,dateFrom:future,dateTo:future})).data);check(reduced.utilization.availableMinutes===1320&&reduced.utilization.occupiedMinutes===30,'Closures and staff time off reduce denominator correctly');
 const secondLocation=(await db.query("insert into public.locations(business_id,address,city,district) values($1,'Fictional second branch','Limassol','Limassol') returning id",[business])).rows[0].id;
 await db.query('insert into public.staff_locations(business_id,staff_id,location_id) values($1,$2,$3)',[business,staff,secondLocation]);
 await db.query("insert into public.location_hours(business_id,location_id,weekday,local_start,local_end) select $1,$2,d,'00:00','24:00' from generate_series(0,6)d",[business,secondLocation]);
 await assert.rejects(db.query("insert into public.staff_hours(business_id,staff_id,location_id,weekday,local_start,local_end) select $1,$2,$3,d,'00:00','24:00' from generate_series(0,6)d",[business,staff,secondLocation]),(err:unknown)=>typeof err==='object'&&err!==null&&'code' in err&&err.code==='23P01');check(true,'Authoritative schema rejects overlapping staff schedules across branches');
 await db.query("insert into public.appointments(business_id,location_id,service_id,staff_id,customer_user_id,status,source,starts_at,ends_at,occupied_from,occupied_until,price_cents_snapshot,duration_minutes_snapshot,buffer_before_minutes_snapshot,buffer_after_minutes_snapshot,service_name_snapshot,policy_snapshot,created_by) select business_id,location_id,service_id,staff_id,customer_user_id,'no_show',source,starts_at,ends_at,occupied_from,occupied_until,price_cents_snapshot,duration_minutes_snapshot,buffer_before_minutes_snapshot,buffer_after_minutes_snapshot,service_name_snapshot,policy_snapshot,created_by from public.appointments where id=$1",[appointment]);
 const overlap=insightsMetricsSchema.parse((await insightsCall(1,{...metricsQuery,dateFrom:future,dateTo:future})).data);check(overlap.utilization.availableMinutes===1320&&overlap.utilization.occupiedMinutes===30,'Overlapping occupied/no-show intervals counted once per staff');
 const zero=insightsMetricsSchema.parse((await insightsCall(3,{...metricsQuery,businessId:other,dateFrom:future,dateTo:future})).data);check(zero.utilization.availableMinutes===0&&zero.utilization.rate===null,'Zero availability has no fabricated utilization rate');
 await db.query("update public.business_members set status='inactive' where business_id=$1 and user_id=$2",[business,manager.id]);check(!!(await insightsCall(5,metricsQuery)).error,'Live manager revocation denies existing analytics session');await db.query("update public.business_members set status='active' where business_id=$1 and user_id=$2",[business,manager.id]);
 for(const [date,hours] of [['2026-03-29',23],['2026-10-25',25]] as const){const r=await db.query("select extract(epoch from upper(w)-lower(w))/3600 hours from(select private.insights_dates(jsonb_build_object('dateFrom',$1::text,'dateTo',$1::text))w)x",[date]);check(Number(r.rows[0].hours)===hours,`Europe/Nicosia DST ${date} has ${hours} elapsed hours`);}
 phase='reviews/reports/support/audit';
 const review=(await db.query("insert into public.reviews(appointment_id,customer_user_id,business_id,rating,body) values($1,$2,$3,1,'Legitimate fictional negative review') returning id",[appointmentIds[0],customer.id,business])).rows[0].id;
 const report=(await db.query("insert into public.review_reports(review_id,reporter_id,reason) values($1,$2,'other') returning id",[review,owner.id])).rows[0].id;
 const support=(await db.query("insert into public.customer_requests(user_id,retry_key,kind,body) values($1,$2,'support','Synthetic help') returning id",[customer.id,randomUUID()])).rows[0].id;
 const privacy=(await db.query("insert into public.customer_requests(user_id,retry_key,kind,body) values($1,$2,'deletion','Synthetic privacy') returning id",[customer.id,randomUUID()])).rows[0].id;
 check(!!(await owner.client.rpc('customer_account',{payload:{operation:'moderate',expectedActorId:owner.id,reviewId:review,status:'hidden',reason:'negative'}})).error,'Owner cannot remove legitimate negative feedback');
 check(publicReviewPageSchema.parse((await customer.client.rpc('get_public_reviews',{business})).data).count===1,'Legitimate negative review initially contributes to public rating');
 const reviewAction=(status:string,expectedState:string)=>({operation:'reviewAction',id:review,status,expectedState,reason:'Synthetic review policy decision',requestId:randomUUID()});
 await good(0,reviewAction('hidden','visible'));check(publicReviewPageSchema.parse((await customer.client.rpc('get_public_reviews',{business})).data).count===0,'Hidden review atomically removed from public count');
 await good(0,reviewAction('visible','hidden'));check(publicReviewPageSchema.parse((await customer.client.rpc('get_public_reviews',{business})).data).average===1,'Restore preserves original negative rating');
 check(!!(await adminCall(0,{operation:'resolveReport',id:report,expectedState:null,reason:'Synthetic null expected-state rejection',requestId:randomUUID()})).error,'Direct authorized RPC rejects null reviewed report state');
 await good(0,{operation:'resolveReport',id:report,expectedState:'open',reason:'Reviewed report; legitimate opinion retained',requestId:randomUUID()});
 const reports=adminPageSchema.parse(await good(0,{operation:'reports',status:'resolved'}));check(reports.rows.some(r=>r.id===report),'Report resolution recorded and queryable');
 check(!!(await adminCall(0,{operation:'supportAction',id:privacy,status:'resolved',expectedState:'received',reason:'privacy',requestId:randomUUID()})).error,'Privacy requests cannot be automatically processed');
 await good(0,{operation:'supportAction',id:support,status:'processing',expectedState:'received',reason:'Reviewed support routing',requestId:randomUUID()});
 const queue=adminPageSchema.parse(await good(0,{operation:'support'}));check(!JSON.stringify(queue).includes('Synthetic help')&&!JSON.stringify(queue).includes(customer.id),'Support triage excludes unrestricted body and account identity');
 const audit=adminPageSchema.parse(await good(0,{operation:'audit',targetId:business,limit:2}));check(audit.rows.length===2&&audit.nextOffset===2,'Audit filters and bounded pagination');
 const list=adminPageSchema.parse(await good(0,{operation:'businesses',search:`Fictional Stage08 Admin ${run}`,limit:1}));check(list.rows.length===1&&list.nextOffset===1,'Business search uses bounded pagination');
 const dashboard=adminDashboardSchema.parse(await good(0,{operation:'dashboard',dateFrom,dateTo}));check(dashboard.searchConversion===null&&dashboard.aiSuccess===null,'Uninstrumented analytics honestly unavailable');
 check(!JSON.stringify(await good(0,{operation:'reviews'})).includes(customer.id),'Admin review queue excludes customer identity');
 check((await admin.client.from('business_members').select('*').eq('business_id',business)).data?.length===0,'Admin has no broad membership browsing');
 // Live authorization must be rechecked after waiting for the canonical business lock.
 if(process.argv.includes('--browser')){phase='hosted browser';await adminInsightsBrowser({users,businessId:business,slug:`stage08-admin-${run}-1`,url,key:e.SUPABASE_DEV_PUBLISHABLE_KEY!,code:()=>totp(enrolled.data.totp.secret),check});}
 phase='concurrent authorization';const locker=new pg.Client(config);await locker.connect();
 try{
  await locker.query('begin');await locker.query('select 1 from public.businesses where id=$1 for update',[business]);
  const waiting=adminCall(0,action(business,'suspend','published'));const promise=Promise.resolve(waiting);await delay(400);
  await db.query('update private.platform_admins set active=false where user_id=$1',[admin.id]);await locker.query('commit');check(!!(await promise).error,'Admin revocation while waiting on business lock blocks mutation');await db.query('update private.platform_admins set active=true where user_id=$1',[admin.id]);
 }finally{await locker.query('rollback');await locker.end();}
 const concurrent=await Promise.all([adminCall(0,action(business,'suspend','published')),customer.client.rpc('create_booking',{payload:{...booking,startsAt:at(4),idempotencyKey:`admin-${run}-race`}})]);check(!concurrent[0]!.error,'Concurrent suspension commits with canonical business locking');
 const race=(await db.query('select status from public.businesses where id=$1',[business])).rows[0];check(race.status==='suspended','Concurrent booking/moderation leaves business suspended');
 check(!!(await customer.client.rpc('create_booking',{payload:{...booking,startsAt:at(5),idempotencyKey:`admin-${run}-after-race`}})).error,'Public bookings denied after concurrent suspension');
 // Removing the actual factor invalidates retained AAL2 access for privileged operations.
 assert.equal((await admin.client.auth.mfa.unenroll({factorId:enrolled.data.id})).error,null);
 const stale=sdk();await stale.auth.setSession({access_token:aal2Token,refresh_token:verified.data.refresh_token});check(!!(await stale.rpc('admin_console',{payload:{operation:'dashboard',expectedActorId:admin.id,dateFrom:today,dateTo:today}})).error,'Retained AAL2 token cannot bypass factor removal');
 const sid=JSON.parse(Buffer.from(aal2Token.split('.')[1]!,'base64url').toString()).session_id;await db.query('delete from auth.sessions where user_id=$1 and id=$2',[admin.id,sid]);check(!!(await adminCall(0,{operation:'access'})).error,'Revoked admin session denied');
 check(JSON.stringify(await snapshot())===JSON.stringify(preserved),'AI settings/51 reservations and notification flags unchanged');
 console.log(`Hosted administration/insights acceptance: ${passed} checks passed`);
}catch(error){console.error(`Acceptance phase: ${phase}`);throw error;}
finally{
 await db.query('rollback');
 // Trusted test cleanup temporarily disables only append-only triggers in this transaction;
 // every DELETE is fenced by invocation-owned actor/business IDs verified below.
 if(businesses.length){await db.query('begin');try{
  const owned=(await db.query('select created_by,name from public.businesses where id=any($1::uuid[]) for update',[businesses])).rows;assert.ok(owned.every(r=>users.some(u=>u.id===r.created_by)&&r.name===`Fictional Stage08 Admin ${run}`));
  const userIds=users.map(u=>u.id);
  await cleanupOwnedAuxiliary(db,userIds,businesses);
  for(const [table,trigger,where,ids] of [
   ['private.admin_audit','admin_audit_append_only','actor_id',userIds],
   ['private.report_resolutions','report_resolution_append_only','actor_id',userIds],
   ['private.review_moderation_events','review_audit_append_only','actor_id',userIds],
  ] as const){await db.query(`alter table ${table} disable trigger ${trigger}`);await db.query(`delete from ${table} where ${where}=any($1::uuid[])`,[ids]);await db.query(`alter table ${table} enable trigger ${trigger}`);}
  await db.query('delete from public.review_reports where review_id in(select id from public.reviews where business_id=any($1::uuid[]))',[businesses]);await db.query('delete from public.reviews where business_id=any($1::uuid[])',[businesses]);
  await db.query('alter table private.notification_delivery_evidence disable trigger notification_evidence_append_only');
  await db.query('delete from private.notification_delivery_evidence where outbox_id in(select id from private.notification_outbox where business_id=any($1::uuid[])) or delivery_id in(select d.id from private.notification_deliveries d join public.notifications n on n.id=d.notification_id where n.business_id=any($1::uuid[]))',[businesses]);
  await db.query('alter table private.notification_delivery_evidence enable trigger notification_evidence_append_only');
  await db.query('delete from private.notification_deliveries where notification_id in(select id from public.notifications where business_id=any($1::uuid[]))',[businesses]);await db.query('delete from public.notifications where business_id=any($1::uuid[])',[businesses]);await db.query('delete from private.notification_outbox where business_id=any($1::uuid[])',[businesses]);
  for(const [table,trigger] of [['private.booking_requests','append_only_requests'],['public.appointment_events','append_only_events'],['public.appointments','appointment_guard']] as const){await db.query(`alter table ${table} disable trigger ${trigger}`);await db.query(`delete from ${table} where business_id=any($1::uuid[])`,[businesses]);await db.query(`alter table ${table} enable trigger ${trigger}`);}
  await db.query('delete from public.businesses where id=any($1::uuid[])',[businesses]);await db.query('commit');
 }catch(error){await db.query('rollback');console.error('Owned fixture cleanup failed: '+(error instanceof Error?error.message:'unknown'));process.exitCode=1;}}
 await db.query('delete from private.platform_admins where user_id=any($1::uuid[])',[users.map(u=>u.id)]);
 for(const u of users){const existing=await trusted.auth.admin.getUserById(u.id);assert.equal(existing.data.user?.email,u.email);assert.equal(existing.data.user?.app_metadata.rantelio_stage_0_8_synthetic,true);assert.equal((await trusted.auth.admin.deleteUser(u.id)).error,null);}
 if(preserved)assert.deepEqual(await snapshot(),preserved);await assertSyntheticDatabase(db);await db.end();console.log('Owned synthetic fixtures cleaned; AI and notification settings preserved');
}
