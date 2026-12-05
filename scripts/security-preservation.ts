import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import console from 'node:console';
import process from 'node:process';
import pg from 'pg';
import {developmentCredentials,validateDatabaseUrl,assertSyntheticDatabase} from './db-cloud.ts';
const env=developmentCredentials();assert.equal(env.SUPABASE_DEV_URL,'https://pdraombytacqqseueuvf.supabase.co');
const db=new pg.Client({connectionString:validateDatabaseUrl(env.SUPABASE_DEV_DATABASE_URL!,'pdraombytacqqseueuvf'),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')}});
await db.connect();
try{
 await assertSyntheticDatabase(db);
 const tables=(await db.query("select schemaname,tablename from pg_tables where schemaname='public' or (schemaname='auth' and tablename in ('users','sessions','mfa_factors','identities')) or (schemaname='private' and tablename<>'notification_invocations') or schemaname='storage' and tablename in ('objects','buckets') order by schemaname,tablename")).rows;
 const baseline:Record<string,string>|null=process.argv.includes('--record')?null:JSON.parse(readFileSync('.tools/stage16-preservation.json','utf8'));
 const hashes:Record<string,string>={};
 for(const t of tables){if(baseline&&!Object.hasOwn(baseline,`${t.schemaname}.${t.tablename}`))continue;assert.match(t.tablename,/^[a-z_]+$/);const rows=(await db.query(`select to_jsonb(t) row from ${t.schemaname}.${t.tablename} t order by to_jsonb(t)::text`)).rows;
  hashes[`${t.schemaname}.${t.tablename}`]=createHash('sha256').update(JSON.stringify(rows)).digest('hex');}
 const path='.tools/stage16-preservation.json';
 if(process.argv.includes('--record')){mkdirSync('.tools',{recursive:true});writeFileSync(path,JSON.stringify(hashes));console.log(`Recorded ${Object.keys(hashes).length} table hashes; no row content written`);}
 else {assert.deepEqual(hashes,JSON.parse(readFileSync(path,'utf8')));console.log(`Preserved ${Object.keys(hashes).length} baseline tables, existing accounts/sessions/data, notification flags and AI ledger exactly`);}
 const flags=(await db.query('select enabled,daily_budget_microeur from private.ai_settings')).rows[0];assert.equal(flags.enabled,false);assert.equal(Number(flags.daily_budget_microeur),0);
 assert.equal(Number((await db.query('select count(*) from private.ai_requests')).rows[0].count),51);
 console.log('AI disabled, budget zero, all 51 retained reservations intact');
}finally{await db.end();}
