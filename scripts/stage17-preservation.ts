/** Read-only Stage 1.7 data and operational gates; historical snapshot is immutable. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import process from 'node:process';
import console from 'node:console';
import pg from 'pg';
import {developmentCredentials,validateDatabaseUrl,assertSyntheticDatabase} from './db-cloud.ts';
const env=developmentCredentials();assert.equal(env.SUPABASE_DEV_URL,'https://pdraombytacqqseueuvf.supabase.co');
const db=new pg.Client({connectionString:validateDatabaseUrl(env.SUPABASE_DEV_DATABASE_URL!,'pdraombytacqqseueuvf'),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')},statement_timeout:20000});
await db.connect();
try{
 await assertSyntheticDatabase(db);
 const baseline=JSON.parse(readFileSync('.tools/stage17-preservation.json','utf8')) as Record<string,string>;
 const additionalPath='.tools/stage17-additional-preservation.json';
 if(process.argv[2]==='--record-additional'){
  const tables=(await db.query("select schemaname,tablename from pg_tables where schemaname='private' and tablename not in ('notification_invocations','abuse_windows') order by tablename")).rows;
  const additional:Record<string,string>={};
  for(const t of tables){const table=`${t.schemaname}.${t.tablename}`;if(Object.hasOwn(baseline,table))continue;assert.match(table,/^private\.[a-z_]+$/);const rows=(await db.query(`select to_jsonb(t) row from ${table} t order by to_jsonb(t)::text`)).rows;additional[table]=createHash('sha256').update(JSON.stringify(rows)).digest('hex');}
  writeFileSync(additionalPath,JSON.stringify({recordedAt:new Date().toISOString(),hashes:additional}),{flag:'wx'});
  console.log(`Recorded ${Object.keys(additional).length} supplemental durable-table hashes after owned cleanup; historical baseline untouched. Operational abuse windows excluded; no row content written.`);
 }
 const additional=JSON.parse(readFileSync(additionalPath,'utf8')) as {recordedAt:string;hashes:Record<string,string>};
 for(const [table,hash]of Object.entries(additional.hashes)){assert.ok(!Object.hasOwn(baseline,table));baseline[table]=hash;}
 const changed:string[]=[];
 for(const [table,expected] of Object.entries(baseline)){
  assert.match(table,/^(public|private|auth|storage)\.[a-z_]+$/);
  const rows=(await db.query(`select to_jsonb(t) row from ${table} t order by to_jsonb(t)::text`)).rows;
  if(createHash('sha256').update(JSON.stringify(rows)).digest('hex')!==expected)changed.push(table);
 }
 assert.deepEqual(changed,[],`Baseline table drift: ${changed.join(', ')}`);
 const flags=(await db.query(`select a.enabled ai_enabled,a.daily_budget_microeur,n.scheduler_enabled,n.email_enabled,n.push_enabled,r.enabled retention_enabled,
  (select count(*) from private.ai_requests) ai_reservations from private.ai_settings a cross join private.notification_settings n cross join private.privacy_retention_settings r`)).rows[0];
 assert.equal(flags.ai_enabled,false);assert.equal(Number(flags.daily_budget_microeur),0);assert.equal(Number(flags.ai_reservations),51);
 assert.equal(flags.email_enabled,false);assert.equal(flags.push_enabled,false);assert.equal(flags.retention_enabled,false);assert.equal(flags.scheduler_enabled,true);
 const scheduler=(await db.query("select j.active,(select max(start_time) from cron.job_run_details d where d.jobid=j.jobid and d.status='succeeded') last_success from cron.job j where j.command like '%notification_tick%'")).rows;
 assert.ok(scheduler.length>0&&scheduler.every(j=>j.active&&j.last_success&&Date.now()-new Date(j.last_success).getTime()<5*60000),'In-app scheduler must be active with a successful run within five minutes');
 console.log(`Preserved ${Object.keys(baseline).length} table hashes: historical 47 plus supplemental durable tables recorded ${additional.recordedAt}; accounts/sessions/data and all 51 AI reservations unchanged.`);
 console.log('AI off/budget zero, external email/push off, destructive retention off; in-app scheduler enabled.');
 console.log(`Scheduler evidence: ${JSON.stringify(scheduler)}`);
}finally{await db.end();}
