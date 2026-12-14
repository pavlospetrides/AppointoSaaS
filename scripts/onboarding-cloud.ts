/** D0.2.1: exact migration + invocation-owned SQL acceptance, always ROLLBACK. */
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {parseEnv} from 'node:util';
import process from 'node:process';
import console from 'node:console';
import pg from 'pg';
import {developmentCredentials,validateDatabaseUrl} from './db-cloud.ts';
if(process.argv.slice(2).join(' ')!=='--rollback-only')throw Error('Only --rollback-only is supported. Permanent application is forbidden.');
const ref='pdraombytacqqseueuvf';
const supplied=process.env.RANTELIO_DEVELOPMENT_ENV_FILE;
const parsed=supplied?parseEnv(readFileSync(resolve(supplied),'utf8')):null;
const env=parsed?{url:parsed.SUPABASE_DEV_URL??parsed.SUPABASE_URL,database:parsed.SUPABASE_DEV_DATABASE_URL??parsed.DATABASE_URL}:(()=>{const value=developmentCredentials();return {url:value.SUPABASE_DEV_URL,database:value.SUPABASE_DEV_DATABASE_URL};})();
assert.equal(env.url,`https://${ref}.supabase.co`);assert.ok(env.database);
assert.ok(existsSync('supabase/certs/supabase-root-2021.crt'));
const client=new pg.Client({connectionString:validateDatabaseUrl(env.database,ref),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')}});
const tables=['auth.users','auth.sessions','public.profiles','public.businesses','public.business_members','public.locations','public.services','public.staff','public.service_locations','public.staff_locations','public.staff_services','public.location_hours','public.staff_hours','public.closures','public.staff_time_off','public.booking_settings','public.appointments','private.publication_decisions','private.ai_requests','private.ai_settings','supabase_migrations.schema_migrations'];
async function baseline(){const result:Record<string,{count:number;hash:string}>={};for(const table of tables){const row=(await client.query(`select count(*)::integer as count,md5(coalesce(string_agg(to_jsonb(t)::text,'' order by to_jsonb(t)::text),'')) as hash from ${table} t`)).rows[0];result[table]=row;}return result;}
function interior(sql:string,end:'commit'|'rollback'){
 assert.equal((sql.match(/^begin;$/gm)??[]).length,1);assert.equal((sql.match(new RegExp(`^${end};$`,'gm'))??[]).length,1);
 return sql.replace(/^begin;$/m,'').replace(new RegExp(`^${end};$`,'m'),'');
}
let before:Awaited<ReturnType<typeof baseline>>|undefined;
try{
 await client.connect();before=await baseline();
 assert.equal(before['private.ai_requests']?.count,51,'Retained AI reservation baseline must remain 51');
 const ai=(await client.query('select enabled,daily_budget_microeur::text from private.ai_settings where singleton')).rows[0];assert.equal(ai.enabled,false);assert.equal(ai.daily_budget_microeur,'0');
 assert.equal((await client.query("select to_regprocedure('public.save_onboarding_operation(uuid,uuid,uuid,text,uuid,jsonb)') as object")).rows[0].object,null,'This rollback probe expects the new migration to remain unapplied');
 // Controlled baseline: identical NULL-ID create retries really produce two
 // records with the installed canonical endpoint. Only invocation-owned rows.
 await client.query('begin');
 const actor=randomUUID();
 await client.query("insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values($1,$2,clock_timestamp(),$3)",[actor,`d021-baseline-${actor}@rantelio.invalid`,{display_name:'Invocation-owned retry baseline'}]);
 const category=(await client.query('select id from public.categories order by id limit 1')).rows[0].id;
 await client.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:actor,role:'authenticated'})]);
 await client.query('set local role authenticated');
 const business=(await client.query('select public.begin_business_onboarding($1,$2) as id',['Invocation-owned retry baseline',category])).rows[0].id;
 const definition={name:'Fictional duplicate retry',description:'SQL rollback baseline only',categoryId:category,priceCents:2500,durationMinutes:30,bufferBeforeMinutes:5,bufferAfterMinutes:10,active:true,locationIds:[],staffIds:[]};
 const first=(await client.query('select public.save_operational_service($1,null,$2) as id',[business,definition])).rows[0].id;
 const second=(await client.query('select public.save_operational_service($1,null,$2) as id',[business,definition])).rows[0].id;
 assert.notEqual(first,second,'Installed service endpoint unexpectedly already supports idempotent create');
 await client.query('rollback');assert.deepEqual(await baseline(),before,'Baseline reproduction must leave no fixture');
 console.log('Original lost-response retry defect reproduced against installed RPC; invocation-owned baseline rolled back.');
 await client.query('begin');
 await client.query("set local statement_timeout='60s'");
 await client.query(interior(readFileSync('supabase/migrations/20261213220000_professional_onboarding.sql','utf8'),'commit'));
 const outputs=await client.query(interior(readFileSync('supabase/tests/onboarding.test.sql','utf8'),'rollback'));
 const lines=(Array.isArray(outputs)?outputs:[outputs]).flatMap((result:pg.QueryResult<Record<string,unknown>>)=>result.rows.flatMap((row:Record<string,unknown>)=>Object.values(row).filter((value):value is string=>typeof value==='string'&&/^(ok |not ok |#|1\.\.)/.test(value))));
 for(const line of lines)console.log(line);
 assert.ok(lines.some(line=>/^ok /.test(line)),'No TAP assertions found');assert.ok(!lines.some(line=>/^not ok |^# Looks like/.test(line)),'SQL acceptance failed');
 await client.query('rollback');
 const after=await baseline();assert.deepEqual(after,before,'Existing table contents must be preserved exactly');
 assert.equal((await client.query("select to_regprocedure('public.save_onboarding_operation(uuid,uuid,uuid,text,uuid,jsonb)') as object")).rows[0].object,null,'DDL must roll back');
 assert.equal((await client.query("select to_regprocedure('public.get_onboarding_readiness(uuid)') as object")).rows[0].object,null,'Readiness DDL must roll back');
 assert.equal((await client.query("select to_regclass('private.onboarding_operation_receipts') as object")).rows[0].object,null,'Receipt table must roll back');
 console.log(`D0.2.1 rollback-only SQL: ${lines.filter(line=>/^ok /.test(line)).length} assertions passed; ${tables.length} table hashes preserved; no permanent migration or fixture.`);
}catch(error){await client.query('rollback').catch(()=>{});if(before){const after=await baseline();assert.deepEqual(after,before,'Rollback preservation failed');}console.error(error instanceof assert.AssertionError?error.message:`Rollback-only acceptance failed (${(error as {code?:string}).code??'unknown'}): ${(error as Error).message}. No credentials or row details logged.`);process.exitCode=1;}
finally{await client.end();}
