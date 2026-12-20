/** Installed acceptance only: real authenticated HTTP + Expo UI. No migration execution or DDL. */
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import process from 'node:process';
import {createClient} from '@supabase/supabase-js';
import type {Database,ScheduleTarget} from '../packages/contracts/src/index.ts';
import {operationalWorkspaceSchema,ownerBusinessSchema,platformCategorySchema} from '../packages/contracts/src/index.ts';
import {hostedDb,hostedEnv as e,protectedSnapshot} from './onboarding-hosted-support.ts';
import {verifyExtendedInstallation,installedEvidence} from './onboarding-extended-installed-verification.ts';
import {verifyInstalledExtendedBrowser} from './onboarding-extended-installed-browser.ts';
import {verifyInstalledCanonical} from './onboarding-extended-installed-canonical.ts';
if(process.argv.slice(2).join(' ')!=='--installed')throw Error('Use --installed; this runner never installs or replays schema.');
let db=hostedDb(),dbFailed=false;db.on('error',()=>{dbFailed=true;});let keepAlive:ReturnType<typeof setInterval>|undefined;
const checks:string[]=[],accounts:{id:string;email:string;password:string;client:ReturnType<typeof client>}[]=[];
const marker='d022-installed-'+randomBytes(8).toString('hex'),name='Fictional D022 installed '+marker;
const client=()=>createClient<Database>(e.SUPABASE_DEV_URL!,e.SUPABASE_DEV_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const admin=createClient<Database>(e.SUPABASE_DEV_URL!,e.SUPABASE_DEV_SECRET_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
const check=(condition:unknown,label:string)=>{assert.ok(condition,label);checks.push(label);process.stdout.write(`ok ${checks.length} - ${label}\n`);};
const demand=(result:{data:unknown;error:{message:string}|null})=>{assert.equal(result.error,null,result.error?.message);return result.data;};
let business='',owner='',phase='read-only verification',before:Awaited<ReturnType<typeof protectedSnapshot>>|undefined,schemaBefore:unknown,receiptsBefore:unknown,quotasBefore:Record<string,Record<string,unknown>>={};
let installation:Awaited<ReturnType<typeof verifyExtendedInstallation>>|undefined,browserResult:Awaited<ReturnType<typeof verifyInstalledExtendedBrowser>>|undefined,failed=false;
async function schemaSnapshot(){return {
 history:(await db.query('select * from supabase_migrations.schema_migrations order by version')).rows,
 functions:(await db.query("select p.oid::regprocedure::text signature,md5(pg_get_functiondef(p.oid)) hash,coalesce(p.proacl::text,'') acl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and p.prokind in ('f','p') order by 1")).rows,
 tables:(await db.query("select n.nspname schema,c.relname name,c.relrowsecurity rls,c.relforcerowsecurity forced,coalesce(c.relacl::text,'') acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relkind='r' and n.nspname in ('public','private') order by 1,2")).rows,
 policies:(await db.query("select schemaname,tablename,policyname,roles,cmd,qual,with_check from pg_policies where schemaname in ('public','private') order by 1,2,3")).rows,
};}
const receipts=async()=>(await db.query("select count(*)::int count,md5(coalesce(string_agg(to_jsonb(t)::text,'' order by to_jsonb(t)::text),'')) hash from private.onboarding_operation_receipts t")).rows[0];
async function provision(label:string){
 const email=`${marker}-${label}@rantelio.invalid`,password=randomBytes(24).toString('base64url'),sdk=client();
 const generated=await admin.auth.admin.generateLink({type:'signup',email,password,options:{data:{display_name:'Fictional extended '+label,locale:'en',onboarding_intent:'professional'}}});assert.equal(generated.error,null);assert.ok(generated.data.user&&generated.data.properties.hashed_token);
 const record={id:generated.data.user.id,email,password,client:sdk};accounts.push(record);
 assert.equal((await admin.auth.admin.updateUserById(record.id,{app_metadata:{rantelio_d022_synthetic:marker}})).error,null);
 assert.equal((await sdk.auth.verifyOtp({token_hash:generated.data.properties.hashed_token,type:'signup'})).error,null);return record;
}
try{
 await db.connect();installation=await verifyExtendedInstallation(db);mkdirSync(installedEvidence,{recursive:true});writeFileSync(installedEvidence+'/installation.json',JSON.stringify(installation,null,2)+'\n');check(installation.checks.length===42,'Read-only exact migration-body, parser, projection, RLS and grants verification passes; no schema/history writes');
 before=await protectedSnapshot(db);schemaBefore=await schemaSnapshot();receiptsBefore=await receipts();quotasBefore=Object.fromEntries((await db.query('select * from private.abuse_windows')).rows.map(row=>[JSON.stringify([row.scope,row.subject,row.window_start]),row]));
 writeFileSync('.tools/d022-extended-installed-before.json',JSON.stringify({marker,before,schema:schemaBefore,receipts:receiptsBefore,quotas:quotasBefore},null,2)+'\n');
 keepAlive=setInterval(()=>{void db.query('select 1').catch(()=>{dbFailed=true;});},20000);
 phase='fixture HTTP setup';const account=await provision('owner'),sdk=account.client;owner=account.id;
 const categories=platformCategorySchema.array().parse(demand(await sdk.rpc('list_platform_categories'))),category=categories[0]!.id;
 business=String(demand(await sdk.rpc('begin_business_onboarding',{business_name:name,category})));
 demand(await sdk.rpc('save_business_profile',{business,profile:{name,slug:marker,categoryId:category,description:'Fictional invocation-owned installed extended-hours acceptance.',phone:'22000000',email:'',website:'',location:{address:'Fictional installed-test road 14',city:'Limassol',district:'Limassol',latitude:null,longitude:null,timezone:'Europe/Nicosia'}}}));
 const location=ownerBusinessSchema.parse(demand(await sdk.rpc('get_owner_business',{business}))).location!.id;
 const mutate=async(operation:'service'|'staff',definition:Record<string,unknown>)=>demand(await sdk.rpc('save_onboarding_operation',{business,expected_actor:owner,request_id:randomUUID(),operation,entity_id:null!,definition:definition as Database['public']['Functions']['save_onboarding_operation']['Args']['definition']}));
 const service=(await mutate('service',{name:'Fictional extended haircut',description:'',categoryId:category,priceCents:2500,durationMinutes:30,bufferBeforeMinutes:5,bufferAfterMinutes:5,active:true,locationIds:[location],staffIds:[]}) as {id:string}).id;
 const staff:string[]=[];for(const publicName of ['Fictional Maria','Fictional Giorgos','Fictional Kostas'])staff.push((await mutate('staff',{publicName,active:true,locationIds:[location],serviceIds:[service],userId:null}) as {id:string}).id);
 demand(await sdk.rpc('save_business_setup_preferences',{business,expected_actor:owner,team_mode:'team'}));
 const workspace=async()=>operationalWorkspaceSchema.parse(demand(await sdk.rpc('get_operational_workspace',{business})));
 check((await workspace()).staff.length===3&&(await workspace()).staffHours.length===0,'Actual authenticated HTTP creates only invocation-owned business, assigned service and three initially unscheduled professionals');
 phase='actual Expo browser acceptance';
 browserResult=await verifyInstalledExtendedBrowser({db,sdk,actor:owner,email:account.email,password:account.password,business,location,staff,name,check});
 const hours=(start:string,end:string,weekday=1)=>[{weekday,start,end}];
 const targets:ScheduleTarget[]=[{locationId:location,staffId:null,intervals:hours('09:00','17:00')},{locationId:location,staffId:staff[0]!,intervals:hours('09:00','17:00')},{locationId:location,staffId:staff[1]!,intervals:[...hours('10:00','14:00',0),...hours('08:00','12:00'),...hours('13:00','19:00')],extendedHours:'bookable'},{locationId:location,staffId:staff[2]!,intervals:hours('10:00','16:00')}];
 const batch=(input:unknown,key=randomUUID(),using=sdk,actor=owner)=>using.rpc('save_onboarding_schedules',{business,expected_actor:actor,request_id:key,definition:input as Database['public']['Functions']['save_onboarding_schedules']['Args']['definition']});
 phase='HTTP atomic rejection';const original=await workspace(),rejected=randomUUID();
 const denied=await batch([{...targets[0],intervals:hours('09:00','18:00')},{...targets[3],intervals:hours('07:00','20:00')}],rejected);
 check(denied.status===400&&denied.error?.message==='OUTSIDE_OPENING_HOURS'&&denied.error.details.includes('Kostas')&&denied.error.hint.includes('Step 5'),'Actual HTTP 400 preserves exact professional/interval reason and actionable owner-approval hint');
 assert.deepEqual(await workspace(),original);check((await db.query('select count(*)::int count from private.onboarding_operation_receipts where business_id=$1 and request_id=$2',[business,rejected])).rows[0].count===0,'Rejected atomic HTTP batch preserves all schedules/authorizations and leaves no success receipt');
 const key=randomUUID(),concurrent=await Promise.all([batch(targets,key),batch(targets,key)]);assert.ok(concurrent.every(r=>!r.error));const once=await workspace();demand(await batch(targets,key));assert.deepEqual(await workspace(),once);
 check((await db.query('select count(*)::int count from private.onboarding_operation_receipts where business_id=$1 and request_id=$2',[business,key])).rows[0].count===1,'Simultaneous and repeated actual HTTP saves reconcile to one receipt without duplicated writes');
 check((await batch([{...targets[3],intervals:hours('11:00','16:00')}],key)).error?.message==='IDEMPOTENCY_CONFLICT','Actual HTTP refuses changing the payload of an existing idempotency key');
 phase='installed canonical booking protections';await verifyInstalledCanonical({db,sdk,actor:owner,business,location,staff,service,targets,check});
 phase='HTTP authorization';const outsider=await provision('outsider');
 check((await batch([targets[2]],randomUUID(),outsider.client,outsider.id)).error?.code==='42501','A different authenticated tenant cannot approve extended hours');
 check((await sdk.rpc('save_business_setup_preferences',{business,expected_actor:outsider.id,card_style:{background:'#ffffff',text:'#111111',pattern:'#000000',strap:'#222222'}})).error?.code==='42501','Forged expected actor cannot save card customization');
 check((await outsider.client.rpc('get_business_setup_preferences',{business})).error?.code==='42501','A different authenticated tenant cannot read owner card customization');
 const owned=await db.query("insert into public.business_members(business_id,user_id,role,status) select id,$1,'staff','active' from public.businesses where id=$2 and created_by=$3 and name=$4",[outsider.id,business,owner,name]);assert.equal(owned.rowCount,1);
 check((await batch([targets[2]],randomUUID(),outsider.client,outsider.id)).error?.code==='42501','An assigned employee cannot grant extended-hours approval or gain owner powers');
 check((await outsider.client.rpc('save_business_setup_preferences',{business,expected_actor:outsider.id,card_style:{background:'#ffffff',text:'#111111',pattern:'#000000',strap:'#222222'}})).error?.code==='42501','Employee membership does not grant owner card-customization permission');
 const session=(await sdk.auth.getSession()).data.session;assert.ok(session);const stale=createClient<Database>(e.SUPABASE_DEV_URL!,e.SUPABASE_DEV_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:'Bearer '+session.access_token}}});assert.equal((await sdk.auth.signOut({scope:'local'})).error,null);
 check((await batch([targets[0]],randomUUID(),stale)).error?.code==='42501','A revoked actual Auth session cannot replay a schedule operation using its old JWT');
 const anonymous=client();check(Boolean((await anonymous.rpc('get_business_setup_preferences',{business})).error),'Anonymous HTTP cannot read private owner customization');
 assert.equal((await sdk.auth.signInWithPassword({email:account.email,password:account.password})).error,null);
 check(ownerBusinessSchema.parse(demand(await sdk.rpc('get_owner_business',{business}))).status==='draft','Acceptance never publishes the synthetic business outside rollback or submits founder data');
}catch(error){failed=true;process.stderr.write(`Installed acceptance failed during ${phase}: ${(error as Error).message}\n`);process.exitCode=1;}
finally{
 clearInterval(keepAlive);
 try{
  if(dbFailed){await db.end().catch(()=>undefined);db=hostedDb();db.on('error',()=>{dbFailed=true;});await db.connect();}
  await db.query('rollback').catch(()=>undefined);
  if(business){const row=(await db.query('select name,created_by from public.businesses where id=$1',[business])).rows[0];assert.ok(row&&row.name===name&&row.created_by===owner,'Never clean an unowned business');await db.query('delete from public.businesses where id=$1 and created_by=$2 and name=$3',[business,owner,name]);}
  for(const account of accounts){const user=await admin.auth.admin.getUserById(account.id);assert.equal(user.error,null);assert.equal(user.data.user?.email,account.email);assert.equal(user.data.user?.app_metadata.rantelio_d022_synthetic,marker);await account.client.auth.signOut({scope:'local'});await db.query('delete from private.abuse_windows where subject=$1',[account.id]);assert.equal((await admin.auth.admin.deleteUser(account.id)).error,null);}
  if(before){
   const after=await protectedSnapshot(db);for(const table of Object.keys(before).filter(t=>t!=='private.abuse_windows'))assert.deepEqual(after[table],before[table],table);assert.deepEqual(await receipts(),receiptsBefore);assert.deepEqual(await schemaSnapshot(),schemaBefore);
   const allowance:unknown[]=[];for(const row of (await db.query('select * from private.abuse_windows')).rows){const key=JSON.stringify([row.scope,row.subject,row.window_start]),old=quotasBefore[key];if(row.subject==='anonymous'&&['marketplace','availability'].includes(row.scope)){if(old){assert.ok(Number(row.units)>=Number(old.units));assert.deepEqual({...row,units:old.units},old);}if(!old||row.units!==old.units)allowance.push({scope:row.scope,subject:'anonymous',before:old?.units??0,after:row.units});}else assert.deepEqual(row,old);delete quotasBefore[key];}assert.deepEqual(quotasBefore,{});
   check(true,'All original business/bookings/Auth/card/audit rows, receipts, schema/function grants/RLS and migration history remain unchanged after invocation-only cleanup');
   mkdirSync(installedEvidence,{recursive:true});writeFileSync(installedEvidence+'/preservation.json',JSON.stringify({protectedTables:Object.keys(before).length-1,originalQuotaRowsPreserved:true,allowedAnonymousQuotaIncrements:allowance,receiptsPreserved:true,allFunctionDefinitionsAndAclsPreserved:true,allRlsPoliciesPreserved:true,migrationHistoryUnchanged:true,cleanup:'Only exact invocation-owned marked account/business rows',schemaChanges:false},null,2)+'\n');
  }
 }catch(error){failed=true;process.stderr.write('Cleanup/preservation verification failed: '+(error as Error).message+'\n');process.exitCode=1;}
 if(installation)writeFileSync(installedEvidence+'/acceptance.json',JSON.stringify({project:'pdraombytacqqseueuvf',kind:'actual-installed-authenticated-HTTP-and-Expo-browser',passed:!failed,phase,checks,installationChecks:installation.checks.length,migrationHistoryRecorded:installation.historyRecorded,browser:browserResult,schemaChanges:false,physicalIPhone:false},null,2)+'\n');
 await db.end();
}
