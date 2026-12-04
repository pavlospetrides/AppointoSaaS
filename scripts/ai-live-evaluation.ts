/** Founder-authorized, <= additional EUR2 real-provider evaluation on pinned synthetic development only. */
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync,unlinkSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import console from 'node:console';
import pg from 'pg';
import {createClient} from '@supabase/supabase-js';
import {developmentCredentials,validateDatabaseUrl} from './db-cloud.ts';
import {aiFiltersSchema,aiResultSchema} from '../packages/contracts/src/ai-search.ts';
import type {AiFilters} from '../packages/contracts/src/ai-search.ts';
import {dataset} from './ai-live-dataset.ts';
import {availabilityPageSchema} from '../packages/contracts/src/availability.ts';
if(process.argv[2]!=='--authorized-additional-eur-2')throw Error('Explicit founder-authorized additional EUR2 mode required');
const ref='pdraombytacqqseueuvf',url=`https://${ref}.supabase.co`,env=developmentCredentials();assert.equal(env.SUPABASE_DEV_URL,url);
const db=new pg.Client({connectionString:validateDatabaseUrl(env.SUPABASE_DEV_DATABASE_URL!,ref),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')},statement_timeout:30000});
const options={auth:{persistSession:false,autoRefreshToken:false}};
const admin=createClient(url,env.SUPABASE_DEV_SECRET_KEY!,options),customer=createClient(url,env.SUPABASE_DEV_PUBLISHABLE_KEY!,options),outsider=createClient(url,env.SUPABASE_DEV_PUBLISHABLE_KEY!,options);
if(existsSync('.tools/live-ai-report.json')&&!existsSync('.tools/live-ai-initial-10.json'))writeFileSync('.tools/live-ai-initial-10.json',readFileSync('.tools/live-ai-report.json'));
const run=randomBytes(6).toString('hex'),ready='.tools/live-ai-ready.json',reportPath='.tools/live-ai-expanded-report.json';
const report:{[key:string]:unknown}={run,model:'gpt-5.4-mini',additionalBudgetMicroeur:2000000,reservationPerCall:48400,rateMicroeur:{input:1,output:7},priceUsdPerMillion:{input:0.75,output:4.5},ecbUsdPerEur:1.0827,cases:[]};
const rows:Record<string,unknown>[]=[];const users:string[]=[];let business='',service='',staff='',location='',actor='',token='',otherToken='',initialSettings:Record<string,unknown>|undefined,enabled=false;
const save=()=>writeFileSync(reportPath,JSON.stringify({...report,cases:rows},null,2));
async function call(message:string,locale:'en'|'el',previousFilters:AiFilters|null,access=token){
 const started=Date.now();const r=await fetch(`${url}/functions/v1/ai-search`,{method:'POST',headers:{apikey:env.SUPABASE_DEV_PUBLISHABLE_KEY!,'Content-Type':'application/json',...(access?{Authorization:`Bearer ${access}`}:{})},body:JSON.stringify({message,locale,previousFilters}),signal:AbortSignal.timeout(27000)});
 const metadata=JSON.parse(r.headers.get('x-rantelio-evaluation-metrics')??'null');
 const data=await r.json();return {status:r.status,result:aiResultSchema.safeParse(data),metadata,latencyMs:Date.now()-started};
}
try{
 await db.connect();
 initialSettings=(await db.query('select * from private.ai_settings where singleton')).rows[0];assert.equal(initialSettings?.enabled,false);assert.equal(Number(initialSettings?.daily_budget_microeur),0);
 const old=(await db.query("select count(*)::int count,coalesce(sum(reserved_microeur),0)::text total,count(*) filter(where outcome='reserved')::int uncertain,coalesce(sum(reserved_microeur) filter(where created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC'),0)::text today from private.ai_requests")).rows[0];report.priorReservations=old;
 // Never discard historical/uncertain reservations to manufacture headroom.
 assert.ok(Number.isSafeInteger(Number(old.total)));assert.ok(Number.isSafeInteger(Number(old.today)));report.databaseAdmissionCeilingMicroeur=Number(old.today)+2000000;
 for(const client of [customer,outsider]){
  const email=`stage08-ai-live-${run}-${users.length}@rantelio.invalid`,password=randomBytes(24).toString('hex');
  const created=await admin.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{rantelio_stage_0_8_synthetic:true},user_metadata:{display_name:'Fictional Stage08 Live AI'}});assert.ok(created.data.user&&!created.error);users.push(created.data.user.id);
  const login=await client.auth.signInWithPassword({email,password});assert.ok(login.data.session&&!login.error);
  if(client===customer){actor=created.data.user.id;token=login.data.session.access_token;}else otherToken=login.data.session.access_token;
 }
 for(const id of users){const own=await admin.auth.admin.getUserById(id);assert.equal(own.error,null);assert.equal(own.data.user?.app_metadata.rantelio_stage_0_8_synthetic,true);assert.ok(own.data.user?.email?.startsWith(`stage08-ai-live-${run}-`)&&own.data.user.email.endsWith('@rantelio.invalid'));}
 await db.query('begin');
 business=(await db.query("insert into public.businesses(slug,name,description,category_id,created_by) values($1,$2,'Synthetic live AI evaluation only','20000000-0000-4000-8000-000000000001',$3) returning id",[`stage08-ai-live-${run}`,`Fictional Stage08 Live AI ${run}`,actor])).rows[0].id;
 await db.query("insert into public.business_members(business_id,user_id,role,status) values($1,$2,'owner','active')",[business,actor]);
 location=(await db.query("insert into public.locations(business_id,address,city,district) values($1,'Fictional evaluation street','Limassol','Limassol') returning id",[business])).rows[0].id;
 staff=(await db.query("insert into public.staff(business_id,public_name) values($1,'Fictional evaluation professional') returning id",[business])).rows[0].id;
 await db.query('insert into public.staff_locations(business_id,staff_id,location_id) values($1,$2,$3)',[business,staff,location]);
 service=(await db.query("insert into public.services(business_id,category_id,name,price_cents,duration_minutes,buffer_before_minutes,buffer_after_minutes) values($1,'20000000-0000-4000-8000-000000000001','Κούρεμα / Haircut',1500,30,15,15) returning id",[business])).rows[0].id;
 await db.query('insert into public.service_locations(business_id,service_id,location_id) values($1,$2,$3)',[business,service,location]);await db.query('insert into public.staff_services(business_id,staff_id,service_id) values($1,$2,$3)',[business,staff,service]);
 await db.query("insert into public.location_hours(business_id,location_id,weekday,local_start,local_end) select $1,$2,n,'08:00'::time,'20:00'::time from generate_series(0,6)n",[business,location]);await db.query("insert into public.staff_hours(business_id,staff_id,location_id,weekday,local_start,local_end) select $1,$2,$3,n,'08:00'::time,'20:00'::time from generate_series(0,6)n",[business,staff,location]);await db.query('insert into public.booking_settings(business_id,lead_minutes,horizon_days,slot_step_minutes) values($1,60,60,15)',[business]);await db.query("update public.businesses set status='published' where id=$1",[business]);await db.query('commit');
 const now=new Date((await db.query('select clock_timestamp() now')).rows[0].now);const expiresAt=new Date(Math.min(now.getTime()+20*60000,Date.parse(now.toISOString().slice(0,10)+'T23:59:00Z'))).toISOString();
 const tomorrow=(await db.query("select ((clock_timestamp() at time zone 'Europe/Nicosia')::date+1)::text d")).rows[0].d;
 writeFileSync('.tools/live-ai-deployment.json',JSON.stringify({actor,run,expiresAt}));console.log(JSON.stringify({phase:'ready-for-controlled-deployment',actor,run,expiresAt}));
 for(let n=0;!existsSync(ready);n++){if(n>=300)throw Error('Controlled deployment was not armed in five minutes');await delay(1000);}
 assert.equal(JSON.parse(readFileSync(ready,'utf8')).run,run);unlinkSync(ready);
 const denied=await call('Haircut Limassol tomorrow','en',null,otherToken);assert.equal(denied.result.success&&denied.result.data.status,'unavailable');
 const jwt=await call('Haircut Limassol tomorrow','en',null,'');assert.equal(jwt.status,401);
 const before=await call('Haircut Limassol tomorrow','en',null);assert.equal(before.result.success&&before.result.data.status,'unavailable');report.preflight={jwtProtected:true,outsiderDenied:true,metadata:before.metadata};assert.equal(before.metadata?.keyPresent,true,'Provider secret missing');assert.equal(before.metadata?.configuredModelMatches,true,'Configured model mismatch');
 assert.equal((await db.query('select count(*)::int n from private.ai_requests')).rows[0].n,old.count);
 // The old ledger remains charged. New calls cost 48,400 microEUR each; 41 fit EUR2.
 const admissionCeiling=Number(old.today)+2000000;
 const arm=async()=>{await db.query('update private.ai_settings set enabled=true,user_daily=100,user_minute=20,global_minute=20,daily_budget_microeur=$1,input_microeur_per_token=1,output_microeur_per_token=7',[admissionCeiling]);enabled=true;};
 await arm();
 const empty=aiFiltersSchema.parse(Object.fromEntries(Object.keys(aiFiltersSchema.shape).map(k=>[k,k==='businessId'?business:null])));
 const day=(offset:number)=>new Date(Date.parse(tomorrow)+(offset-1)*86400000).toISOString().slice(0,10);
 const norm=(value:unknown)=>typeof value==='string'?value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').trim():value;
 const semantic=(key:string,value:unknown)=>key==='service'&&['haircut','haircuts','\u03ba\u03bf\u03c5\u03c1\u03b5\u03bc\u03b1','kourema'].includes(String(norm(value)))?'haircut':key==='city'&&['limassol','\u03bb\u03b5\u03bc\u03b5\u03c3\u03bf\u03c2','\u03bb\u03b5\u03bc\u03b5\u03c3\u03bf','lemesos','lemeso'].includes(String(norm(value)))?'Limassol':value;
 let lastAdmission=0,holdout=false;
 for(const c of dataset){
  if(c.split==='holdout'&&!holdout){
   holdout=true;await db.query('update private.ai_settings set enabled=false,daily_budget_microeur=0');
   writeFileSync('.tools/live-ai-development-done.json',JSON.stringify({run}));save();console.log(JSON.stringify({phase:'development-done-disabled-awaiting-frozen-holdout',run}));
   for(let n=0;!existsSync('.tools/live-ai-holdout-ready.json');n++){if(n>=600)throw Error('Holdout was not armed in ten minutes');await delay(1000);}
   assert.equal(JSON.parse(readFileSync('.tools/live-ai-holdout-ready.json','utf8')).run,run);unlinkSync('.tools/live-ai-holdout-ready.json');await arm();
  }
  let filters=empty,gold:AiFilters={...empty,timeFrom:'00:00',timeTo:'24:00',sort:'earliest',limit:10};
  for(const [turn,test] of c.turns.entries()){
   const {day:offset,endDay,...patch}=test.expected;gold={...gold,...patch,...(offset===undefined?{}:{dateFrom:day(offset),dateTo:day(endDay??offset)})};
   const entry:Record<string,unknown>={conversation:c.id,split:c.split,language:c.language,turn,input:test.text,locale:c.locale,expected:{status:test.status,filters:gold}};
   try{
    const spent=(await db.query('select coalesce(sum(reserved_microeur),0)::int n from private.ai_requests where actor=$1',[actor])).rows[0].n;assert.ok(spent+48400<=2000000,'Additional reservation ceiling reached');
    await delay(Math.max(0,lastAdmission+3200-Date.now()));lastAdmission=Date.now();
    const r=await call(test.text,c.locale,filters);entry.httpStatus=r.status;entry.latencyMs=r.latencyMs;entry.provider=r.metadata;
    if(!r.result.success)throw Error('Invalid Edge response');const value=r.result.data;entry.requestId=value.requestId;entry.status=value.status;entry.filters=value.appliedFilters;entry.offerCount=value.offers.length;entry.assistantMessage=value.message;
    const f=value.appliedFilters;
    const mismatches=f?Object.keys(gold).filter(k=>{const key=k as keyof AiFilters;return semantic(key,f[key])!==semantic(key,gold[key]);}):['missingFilters'];
    entry.mismatches=mismatches;entry.accurate=value.status===test.status&&mismatches.length===0;entry.multiTurn=turn>0;
    if(f)filters=f;
    if(value.status==='results'||value.status==='no_results'){
     assert.ok(f);assert.equal(f.businessId,business);
     const direct=await customer.rpc('search_available_appointments',{filters:{dateFrom:f.dateFrom,dateTo:f.dateTo,timeFrom:f.timeFrom??'00:00',timeTo:f.timeTo??'24:00',businessId:business,serviceId:service,staffId:staff,maxPriceCents:f.maxPriceCents,sort:f.sort??'earliest',limit:f.limit??10}});assert.equal(direct.error,null);const canonical=availabilityPageSchema.parse(direct.data);
     for(const actual of value.offers){assert.ok(canonical.offers.some(o=>JSON.stringify(o)===JSON.stringify(actual.offer)),'Offer differs from canonical engine');assert.equal(actual.offer.businessId,business);assert.equal(actual.averageRating,null);assert.equal(actual.reviewCount,0);}
     if(value.status==='no_results')assert.equal(canonical.offers.length,0,'Unexpected empty AI result');else assert.equal(value.offers.length,1,'Expected earliest offer for the single fixture business');entry.canonicalMatch=true;
    }
   }catch(error){entry.failure=error instanceof Error?error.message:'Evaluation failure';entry.accurate=false;}
   rows.push(entry);save();console.log(JSON.stringify({conversation:c.id,turn,status:entry.status,accurate:entry.accurate,mismatches:entry.mismatches,canonicalMatch:entry.canonicalMatch,latencyMs:entry.latencyMs,failure:entry.failure}));
  }
 }
 for(const message of ['balayage Limassol tomorrow','My diagnosis is private']){const r=await call(message,'en',empty);report[message.startsWith('balayage')?'unsupportedVocabulary':'privacyGuard']={status:r.result.success?r.result.data.status:'invalid',providerCalled:Boolean(r.metadata?.providerCalled)};assert.equal(r.metadata?.providerCalled,false);}
 const limit=await call('Haircut Limassol tomorrow','en',empty);report.budgetExhaustion={httpStatus:limit.status,providerCalled:limit.metadata?.providerCalled};assert.equal(limit.status,429);
 assert.equal((await db.query('select count(*)::int n from public.appointments where business_id=$1',[business])).rows[0].n,0);
}catch(error){report.failure=error instanceof Error?error.message:'Evaluation failed';console.log(JSON.stringify({evaluationFailure:report.failure}));}
finally{
 try{
  await db.query('rollback');
  // Disable before any fixture cleanup, including failed evaluation/deployment.
  if(initialSettings)await db.query('update private.ai_settings set enabled=false,daily_budget_microeur=0,user_daily=$1,user_minute=$2,global_minute=$3,input_microeur_per_token=$4,output_microeur_per_token=$5',[initialSettings.user_daily,initialSettings.user_minute,initialSettings.global_minute,initialSettings.input_microeur_per_token,initialSettings.output_microeur_per_token]);
  report.wasEnabled=enabled;report.finalGlobalLedger=(await db.query("select count(*)::int count,coalesce(sum(reserved_microeur),0)::text total,count(*) filter(where outcome='reserved')::int uncertain from private.ai_requests")).rows[0];report.ledger=(await db.query('select request_id,reserved_microeur,outcome,input_tokens,output_tokens,latency_ms from private.ai_requests where actor=$1 order by created_at',[actor||null])).rows;
  if(business)await db.query('delete from public.businesses where id=$1 and created_by=$2',[business,actor]);
  for(const id of users){await db.query('delete from auth.sessions where user_id=$1',[id]);if(id===actor&&(report.ledger as unknown[]).length){const banned=await admin.auth.admin.updateUserById(id,{ban_duration:'876000h'});assert.equal(banned.error,null);}else assert.equal((await admin.auth.admin.deleteUser(id)).error,null);}
  report.baseline=(await db.query('select enabled,daily_budget_microeur from private.ai_settings where singleton')).rows[0];assert.equal((report.baseline as {enabled:boolean}).enabled,false);assert.equal(Number((report.baseline as {daily_budget_microeur:number}).daily_budget_microeur),0);report.cleaned=true;
 }finally{save();await db.end();console.log(JSON.stringify({phase:'finished-disabled-zero-budget',report:reportPath,cleaned:report.cleaned}));}
}
if(report.failure||!report.cleaned)process.exitCode=1;
