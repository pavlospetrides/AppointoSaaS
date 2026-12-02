/** Guarded, rollback-only hosted Stage 0.6 rehearsal and synthetic query measurement. */
import { readFileSync,readdirSync } from 'node:fs';
import process from 'node:process';
import console from 'node:console';
import pg from 'pg';
import { developmentCredentials,validateDatabaseUrl,requirePinnedTarget,assertSyntheticDatabase } from './db-cloud.ts';
if(![undefined,'test','rehearse','plan'].includes(process.argv[2]))throw new Error('Use test, rehearse or plan');
const testFile=process.argv[3]??'availability.test.sql';
if(!readdirSync('supabase/tests').filter(name=>name.endsWith('.test.sql')).includes(testFile))throw new Error('Use an existing SQL test filename');
const target=JSON.parse(readFileSync('supabase/development.json','utf8'));requirePinnedTarget(target);
const credentials=developmentCredentials();
if(credentials.SUPABASE_DEV_URL!==`https://${target.projectRef}.supabase.co`)throw new Error('Endpoint mismatch');
const client=new pg.Client({connectionString:validateDatabaseUrl(credentials.SUPABASE_DEV_DATABASE_URL!,target.projectRef),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')},statement_timeout:60000});
await client.connect();
try{
 await assertSyntheticDatabase(client);
 if(process.argv[2]==='plan'){
  await client.query('begin');
  await client.query(readFileSync('supabase/tests/availability.plan.sql','utf8'));
  const migration=(await client.query("select pg_get_functiondef('private.search_availability(jsonb,timestamptz)'::regprocedure) definition")).rows[0].definition as string;
  let query=migration.slice(migration.indexOf(' with inventory'),migration.indexOf(' return result;')).replace(' into result;',';');
  const literals:Record<string,string>={first_day:"date '2026-12-07'",last_day:"date '2026-12-13'",from_time:"time '00:00'",to_time:"time '24:00'",business_filter:'null::uuid',location_filter:'null::uuid',service_filter:"'50000000-0000-4000-8000-000000000001'::uuid",staff_filter:'null::uuid',category_filter:'null::uuid',max_price:'null::integer',q:"'{}'::jsonb",server_now:"timestamptz '2026-12-01T00:00Z'",sort_mode:"'earliest'::text",after_key:'null::text[]',page_size:'50',fingerprint:"'scale'::text"};
  for(const [name,value] of Object.entries(literals))query=query.replace(name==='q'?/\bq(?=->)/g:new RegExp('\\b'+name+'\\b','g'),'('+value+')');
  const plan=await client.query('explain (analyze,buffers,format text) '+query);
  console.log('100 synthetic providers, 700 weekly intervals, seven search days, capped 50 offers.');
  console.log(plan.rows.map(row=>row['QUERY PLAN']).join('\n'));
 }else if(process.argv[2]==='rehearse'){
  const history=await client.query('select version from supabase_migrations.schema_migrations');
  const applied=new Set(history.rows.map(row=>row.version as string));
  await client.query('begin');
  for(const file of readdirSync('supabase/migrations').filter(name=>name.endsWith('.sql')&&!applied.has(name.slice(0,14))).sort()){
   await client.query(readFileSync(`supabase/migrations/${file}`,'utf8').replace(/^begin;\s*/i,'').replace(/commit;\s*$/i,''));
  }
 }
 if(process.argv[2]==='plan'){await client.query('rollback');}else{
 const sql=readFileSync(`supabase/tests/${testFile}`,'utf8');
 const results=await client.query(process.argv[2]==='rehearse'?sql.replace(/^([\s\S]*?)begin;/,'$1'):sql) as unknown as pg.QueryResult[];
 const lines=results.flatMap(result=>result.rows.flatMap(row=>Object.values(row).filter(value=>typeof value==='string') as string[]));
 const failures=lines.filter(line=>/^not ok|^#|^Bail out/m.test(line));
 console.log(lines.filter(line=>/^ok |^1\.\./.test(line)).join('\n'));
 if(failures.length){console.error(failures.join('\n'));process.exitCode=1;}
}
}catch(error){console.error(error instanceof Error?error.message:'Hosted verification failed');process.exitCode=1;}
finally{await client.query('rollback');await client.end();}
