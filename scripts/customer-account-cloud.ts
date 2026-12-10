/** Actual hosted Stage 1.1 acceptance. Invocation-owned synthetic data only. */
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHmac} from 'node:crypto';
import {readFileSync} from 'node:fs';
import console from 'node:console';
import {setTimeout as delay} from 'node:timers/promises';
import pg from 'pg';
import {createClient} from '@supabase/supabase-js';
import type {Database,Json} from '../packages/contracts/src/database.types.ts';
import {accountProfileSchema,favoritePageSchema,publicReviewPageSchema} from '../packages/contracts/src/customer-account.ts';
import {privacyPolicyVersion} from '../packages/contracts/src/privacy.ts';
import {accountBrowserAcceptance} from './customer-account-browser.ts';
import {cleanupOwnedAuxiliary} from './stage17-fixture-cleanup.ts';
import {developmentCredentials,validateDatabaseUrl,assertSyntheticDatabase} from './db-cloud.ts';
const env=developmentCredentials(),ref='pdraombytacqqseueuvf';
if(env.SUPABASE_DEV_URL!==`https://${ref}.supabase.co`)throw Error('Target mismatch');
const db=new pg.Client({connectionString:validateDatabaseUrl(env.SUPABASE_DEV_DATABASE_URL!,ref),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')},statement_timeout:60000});
const sdk=()=>createClient<Database>(env.SUPABASE_DEV_URL!,env.SUPABASE_DEV_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
const admin=createClient<Database>(env.SUPABASE_DEV_URL!,env.SUPABASE_DEV_SECRET_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
const guest=sdk(),run=randomBytes(6).toString('hex');
const users:{id:string;email:string;password:string;client:ReturnType<typeof sdk>}[]=[];
const businesses:string[]=[];const appointments:string[]=[];let passed=0;
const check=(condition:unknown,label:string)=>{assert.ok(condition,label);console.log(`ok ${++passed} - ${label}`);};
async function call(index:number,operation:string,fields:Record<string,unknown>={}){return users[index]!.client.rpc('customer_account',{payload:{operation,expectedActorId:users[index]!.id,...fields} as Json});}
async function ok(index:number,operation:string,fields:Record<string,unknown>={}){const r=await call(index,operation,fields);if(r.error)throw Error(`RPC ${operation}: ${r.error.message}`);return r.data;}
const publicPage=async(b=businesses[0]!)=>{const r=await guest.rpc('get_public_reviews',{business:b});assert.equal(r.error,null);return r.data===null?null:publicReviewPageSchema.parse(r.data);};
const privacy=(index:number,fields:Record<string,unknown>)=>users[index]!.client.rpc('privacy_account',{payload:{expectedActorId:users[index]!.id,...fields} as Json});
let assuredAdmin=false;
async function moderate(reviewId:string,reason:string){
 // Stage1.5 intentionally retired customer_account moderation. Establish an
 // actual verified factor/session and use the canonical administrative RPC.
 const actor=users[5]!;
 if(!assuredAdmin){
  const enrollment=await actor.client.auth.mfa.enroll({factorType:'totp',friendlyName:`Synthetic account ${run}`});assert.ok(enrollment.data&&!enrollment.error);
  let bits='';for(const ch of enrollment.data.totp.secret.replace(/=/g,'').toUpperCase())bits+='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(ch).toString(2).padStart(5,'0');
  const key=Buffer.from((bits.match(/.{8}/g)??[]).map(b=>parseInt(b,2))),counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
  const digest=createHmac('sha1',key).update(counter).digest(),offset=digest[digest.length-1]!&15,code=((digest.readUInt32BE(offset)&0x7fffffff)%1000000).toString().padStart(6,'0');
  assert.equal((await actor.client.auth.mfa.challengeAndVerify({factorId:enrollment.data.id,code})).error,null);assuredAdmin=true;
 }
 const result=await actor.client.rpc('admin_console',{payload:{operation:'reviewAction',id:reviewId,status:'hidden',expectedState:'visible',reason,requestId:randomUUID(),expectedActorId:actor.id}});
 assert.equal(result.error,null,result.error?.message);
}
try{
 await db.connect();await assertSyntheticDatabase(db);
 for(let i=0;i<7;i++){
  const email=`stage08-account-${run}-${i}@rantelio.invalid`,password=randomBytes(24).toString('hex');
  const r=await admin.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{rantelio_stage_0_8_synthetic:true},user_metadata:{display_name:`Fictional Stage08 Account ${i}`}});assert.ok(r.data.user&&!r.error);
  const user={id:r.data.user.id,email,password,client:sdk()};users.push(user);assert.equal((await user.client.auth.signInWithPassword({email,password})).error,null);
 }
 await db.query('begin');
 for(let i=0;i<2;i++){
  const owner=users[i===0?2:6]!.id;
  const b=(await db.query("insert into public.businesses(slug,name,category_id,created_by) values($1,$2,'20000000-0000-4000-8000-000000000001',$3) returning id",[`stage08-account-${run}-${i}`,`Fictional Stage08 Account ${run}`,owner])).rows[0].id as string;businesses.push(b);
  await db.query("insert into public.business_members(business_id,user_id,role) values($1,$2,'owner')",[b,owner]);
  if(i===0){await db.query("insert into public.business_members(business_id,user_id,role) values($1,$2,'manager'),($1,$3,'staff')",[b,users[3]!.id,users[4]!.id]);}
  const l=(await db.query("insert into public.locations(business_id,address,city,district) values($1,'Synthetic account street','Limassol','Limassol') returning id",[b])).rows[0].id as string;
  const s=(await db.query("insert into public.services(business_id,category_id,name,price_cents,duration_minutes) values($1,'20000000-0000-4000-8000-000000000001','Synthetic account service',1500,30) returning id",[b])).rows[0].id as string;
  const st=(await db.query("insert into public.staff(business_id,public_name) values($1,'Synthetic professional') returning id",[b])).rows[0].id as string;
  await db.query('insert into public.service_locations(business_id,service_id,location_id) values($1,$2,$3)',[b,s,l]);await db.query('insert into public.staff_locations(business_id,staff_id,location_id) values($1,$2,$3)',[b,st,l]);await db.query('insert into public.staff_services(business_id,staff_id,service_id) values($1,$2,$3)',[b,st,s]);
  await db.query('insert into public.booking_settings(business_id) values($1)',[b]);
  await db.query("update public.businesses set status='published' where id=$1",[b]);
  if(i===0){
   for(const [n,status,source,customer] of [[0,'completed','web',users[0]!.id],[1,'completed','mobile',users[0]!.id],[2,'confirmed','web',users[0]!.id],[3,'cancelled','web',users[0]!.id],[4,'no_show','web',users[0]!.id],[5,'completed','web',users[1]!.id],[6,'completed','manual',null],[7,'completed','web',users[0]!.id]] as const){
    const r=await db.query(`insert into public.appointments(business_id,location_id,service_id,staff_id,customer_user_id,status,source,starts_at,ends_at,occupied_from,occupied_until,price_cents_snapshot,duration_minutes_snapshot,buffer_before_minutes_snapshot,buffer_after_minutes_snapshot,service_name_snapshot,policy_snapshot,created_by,cancelled_by,cancelled_at)
    values($1,$2,$3,$4,$5,$6,$7,now()-interval '10 days'+$8*interval '1 hour',now()-interval '10 days'+$8*interval '1 hour'+interval '30 minutes',now()-interval '10 days'+$8*interval '1 hour',now()-interval '10 days'+$8*interval '1 hour'+interval '30 minutes',1500,30,0,0,'Synthetic account service','{"leadMinutes":60,"horizonDays":60,"slotStepMinutes":15,"cancellationCutoffMinutes":1440,"policyVersion":1}',$9,case when $6='cancelled' then $9::uuid else null end,case when $6='cancelled' then now() else null end) returning id`,[b,l,s,st,customer,status,source,n,owner]);appointments.push(r.rows[0].id as string);
   }
  }
 }
 await db.query("insert into private.platform_admins(user_id,provisioned_by) values($1,'Synthetic Stage 1.1 acceptance')",[users[5]!.id]);
 await db.query('commit');
 const b=businesses[0]!;
 const profile={displayName:'Synthetic preference name',locale:'el',preferences:{appearance:'dark',city:'Nicosia',emailNotifications:false,pushNotifications:false}};
 if(!process.argv.includes('--browser-only')&&!process.argv.includes('--session-race')){
 check((await publicPage())?.count===0&&(await publicPage())?.average===null,'Honest public zero-review aggregate');
 check((await guest.rpc('customer_account',{payload:{operation:'favorites',expectedActorId:users[0]!.id}})).error,'Anonymous account access denied');
 await Promise.all([ok(0,'favorite',{businessId:b,saved:true}),ok(0,'favorite',{businessId:b,saved:true})]);
 check((await db.query('select count(*) from public.favorites where user_id=$1 and business_id=$2',[users[0]!.id,b])).rows[0].count==='1','Concurrent favorite uniqueness and idempotent save');
 const secondDevice=sdk();assert.equal((await secondDevice.auth.signInWithPassword({email:users[0]!.email,password:users[0]!.password})).error,null);
 const persisted=await secondDevice.rpc('customer_account',{payload:{operation:'favorites',expectedActorId:users[0]!.id}});
 check(!persisted.error&&favoritePageSchema.parse(persisted.data).favorites[0]?.business?.id===b,'Independent device session sees persisted favorite');
 check(favoritePageSchema.parse(await ok(1,'favorites')).favorites.length===0,'Favorites isolated by account');
 check((await call(1,'favorites',{expectedActorId:users[0]!.id})).error,'Foreign expected actor denied');
 await db.query("update public.businesses set status='suspended' where id=$1",[b]);
 check(favoritePageSchema.parse(await ok(0,'favorites')).favorites[0]?.business===null,'Suspended saved business has no private profile projection');
 check((await call(0,'favorite',{businessId:b,saved:true})).error,'Saving suspended business denied');
 await db.query("update public.businesses set status='published' where id=$1",[b]);
 await ok(0,'favorite',{businessId:b,saved:false});await ok(0,'favorite',{businessId:b,saved:false});
 check(favoritePageSchema.parse(await ok(0,'favorites')).favorites.length===0,'Idempotent removal persists');
 for(const i of [2,3,4,5,6])check((await call(0,'review',{appointmentId:appointments[i],rating:4,body:''})).error,`Ineligible appointment ${i} denied`);
 for(const fields of [{rating:0},{rating:6},{rating:1.5},{body:'x'.repeat(2001)}])check((await call(0,'review',{appointmentId:appointments[0],rating:5,body:'',...fields})).error,'Hosted review bounds enforced');
 const attempts=await Promise.all([call(0,'review',{appointmentId:appointments[0],rating:5,body:'Synthetic verified review'}),call(0,'review',{appointmentId:appointments[0],rating:5,body:'Synthetic verified review'})]);
 check(attempts.filter(r=>!r.error).length===1,'Concurrent duplicate submissions produce exactly one review');
 const review=(await db.query('select id from public.reviews where appointment_id=$1',[appointments[0]])).rows[0].id as string;
 await ok(0,'review',{appointmentId:appointments[1],rating:3,body:'Synthetic second review'});
 check((await publicPage())?.count===2&&(await publicPage())?.average===4,'Public aggregate uses actual eligible reviews');
 const projected=(await guest.rpc('get_public_business',{business_slug:`stage08-account-${run}-0`})).data as Record<string,Json>;
 check(projected.reviewCount===2&&projected.averageRating===4,'Catalogue contract projects actual rating metadata');
 const publicJSON=JSON.stringify(await publicPage());check(!publicJSON.includes(users[0]!.id)&&!publicJSON.includes(appointments[0]!)&&!publicJSON.includes(users[0]!.email),'Public reviews omit account/contact/appointment identity');
 await ok(2,'respond',{reviewId:review,body:'Synthetic owner response'});check((await publicPage())?.reviews.some(r=>r.response==='Synthetic owner response'),'Authorized owner response visible');
 await ok(3,'respond',{reviewId:review,body:'Synthetic manager response'});check((await publicPage())?.reviews.some(r=>r.response==='Synthetic manager response'),'Authorized manager can edit response');
 for(const i of [0,1,4,6]){check((await call(i,'respond',{reviewId:review,body:'Unauthorized'})).error,'Customer/staff/unrelated tenant response denied');check((await call(i,'businessReviews',{businessId:b})).error,'Unauthorized business management read denied');}
 for(const table of ['reviews','favorites','review_reports','customer_requests'] as const)check((await users[2]!.client.from(table).select('*')).error,`No direct ${table} table access`);
 check((await users[2]!.client.from('reviews').update({body:'Forged',rating:1,status:'hidden'}).eq('id',review)).error,'Owner cannot edit customer review or moderation state');
 await Promise.all([ok(2,'report',{reviewId:review,reason:'abuse'}),ok(2,'report',{reviewId:review,reason:'abuse'})]);check((await db.query('select count(*) from public.review_reports where review_id=$1',[review])).rows[0].count==='1','Duplicate report protected');
 check((await call(2,'report',{reviewId:review,reason:'invented'})).error,'Invalid report reason denied');
 check((await call(2,'moderate',{reviewId:review,status:'hidden',reason:'Unauthorized'})).error,'Owner cannot moderate own review');
 await moderate(review,'Synthetic moderation acceptance');
 check((await call(5,'moderate',{reviewId:review,status:'hidden',reason:'Retired API'})).error,'Even an AAL2 administrator cannot bypass the canonical moderation boundary through the retired RPC');
 check((await publicPage())?.count===1&&(await publicPage())?.average===3&&!(await publicPage())?.reviews.some(r=>r.id===review),'Moderation immediately hides content and updates aggregates');
 check((await db.query('select actor_id,reason from private.review_moderation_events where review_id=$1',[review])).rows[0].actor_id===users[5]!.id,'Moderation actor/reason audit persisted');
 await ok(0,'saveProfile',profile);const prefs=await secondDevice.rpc('customer_account',{payload:{operation:'profile',expectedActorId:users[0]!.id}});check(!prefs.error&&accountProfileSchema.parse(prefs.data).locale==='el'&&accountProfileSchema.parse(prefs.data).preferences.city==='Nicosia','Preferences persist across independent devices');
 check((await call(1,'saveProfile',{...profile,expectedActorId:users[0]!.id})).error,'Foreign profile update denied');
 const retryKey=randomUUID(),submission={operation:'submit',retryKey,kind:'export',confirmation:true,policyVersion:privacyPolicyVersion};
 const requests=await Promise.all([privacy(0,submission),privacy(0,submission)]);for(const request of requests)assert.equal(request.error,null,request.error?.message);
 check((await db.query('select count(*) from public.customer_requests where user_id=$1',[users[0]!.id])).rows[0].count==='1','Support/privacy retry accepts one persisted request');
 check((await privacy(0,{...submission,kind:'deletion'})).error,'Conflicting retry payload denied');
 const isolated=await privacy(1,{operation:'requests'});assert.equal(isolated.error,null);check(JSON.stringify(isolated.data).includes('"requests":[]'),'Support/privacy requests isolated by actor');
 await users[1]!.client.auth.signOut({scope:'global'});check((await call(1,'favorites')).error,'Logged out session denied');
 }else{
 await ok(0,'review',{appointmentId:appointments[0],rating:5,body:'Synthetic verified review'});await ok(0,'review',{appointmentId:appointments[1],rating:3,body:'Synthetic second review'});const review=(await db.query('select id from public.reviews where appointment_id=$1',[appointments[0]])).rows[0].id as string;await moderate(review,'Synthetic browser setup');
 }
 if(process.argv.includes('--session-race')){
  const blocker=(await db.query('select pg_backend_pid() id')).rows[0].id as number;
  await db.query('begin');await db.query('select id from public.appointments where id=$1 for update',[appointments[5]]);
  const queued=call(1,'review',{appointmentId:appointments[5],rating:4,body:'Synthetic expired waiter'});
  let blocked=false;
  for(let n=0;n<150;n++){const locks=await db.query("select count(*) from pg_stat_activity where wait_event_type='Lock' and $1=any(pg_blocking_pids(pid))",[blocker]);if(Number(locks.rows[0].count)>0){blocked=true;break;}await delay(20);}
  check(blocked,'Review submission actually waits behind held appointment lock');
  await db.query("update auth.sessions set not_after=clock_timestamp()-interval '1 second' where user_id=$1",[users[1]!.id]);await db.query('commit');
  const result=await queued;check(result.error?.message==='UNAUTHENTICATED','Session expiring while queued cannot accept a review');
  check((await db.query('select count(*) from public.reviews where appointment_id=$1',[appointments[5]])).rows[0].count==='0','Expired review waiter leaves no persisted review');
 }
 if(process.argv.includes('--browser')||process.argv.includes('--browser-only')){await ok(0,'saveProfile',{...profile,locale:'en'});await accountBrowserAcceptance({users,businessId:b,slug:`stage08-account-${run}-0`,appointmentId:appointments[7]!,url:env.SUPABASE_DEV_URL!,key:env.SUPABASE_DEV_PUBLISHABLE_KEY!,check});}
 console.log(`Hosted Stage 1.1 acceptance: ${passed} checks passed.`);
}catch(error){console.error(error instanceof Error?error.message:'Hosted acceptance failed');process.exitCode=1;}
finally{
 await db.query('rollback');
 if(businesses.length){await db.query('begin');try{
  const owned=await db.query('select created_by,name from public.businesses where id=any($1::uuid[]) for update',[businesses]);assert.ok(owned.rows.every(r=>users.some(u=>u.id===r.created_by)&&r.name===`Fictional Stage08 Account ${run}`));
  await cleanupOwnedAuxiliary(db,users.map(u=>u.id),businesses);
  await db.query('alter table private.review_moderation_events disable trigger review_audit_append_only');
  await db.query('delete from private.review_moderation_events where review_id in(select id from public.reviews where business_id=any($1::uuid[]))',[businesses]);
  await db.query('alter table private.review_moderation_events enable trigger review_audit_append_only');
  await db.query('delete from public.review_reports where review_id in(select id from public.reviews where business_id=any($1::uuid[]))',[businesses]);
  await db.query('delete from public.reviews where business_id=any($1::uuid[])',[businesses]);
  await db.query('alter table public.appointments disable trigger appointment_guard');await db.query('delete from public.appointments where business_id=any($1::uuid[]) and id=any($2::uuid[])',[businesses,appointments]);await db.query('alter table public.appointments enable trigger appointment_guard');
  await db.query('delete from public.businesses where id=any($1::uuid[])',[businesses]);await db.query('commit');
 }catch{await db.query('rollback');console.error('Owned fixture cleanup blocked; inspect retained records');process.exitCode=1;}}
 for(const u of users){const existing=await admin.auth.admin.getUserById(u.id);if(existing.data.user?.email!==u.email||existing.data.user.app_metadata.rantelio_stage_0_8_synthetic!==true){console.error('Cleanup ownership mismatch');process.exitCode=1;continue;}assert.equal((await admin.auth.admin.deleteUser(u.id)).error,null);}
 await assertSyntheticDatabase(db);await db.end();console.log('Invocation-owned fixture cleanup and synthetic baseline verification passed.');
}
