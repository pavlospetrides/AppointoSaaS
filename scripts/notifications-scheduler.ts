/** Founder-authorized development scheduler activation. Never configures a provider. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import console from 'node:console';
import process from 'node:process';
import pg from 'pg';
import {developmentCredentials,validateDatabaseUrl,assertSyntheticDatabase} from './db-cloud.ts';
const action=process.argv[2];if(!['--enable-development','--disable-development'].includes(action??'')||process.argv.length!==3)throw Error('Explicit development scheduler action required');
const env=developmentCredentials(),url='https://pdraombytacqqseueuvf.supabase.co';assert.equal(env.SUPABASE_DEV_URL,url);
const db=new pg.Client({connectionString:validateDatabaseUrl(env.SUPABASE_DEV_DATABASE_URL!,'pdraombytacqqseueuvf'),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')},statement_timeout:15000});
try{
 await db.connect();await assertSyntheticDatabase(db);
 if(action==='--disable-development'){await db.query('update private.notification_settings set scheduler_enabled=false');console.log('Development notification scheduler disabled; queued data preserved.');}
 else{
  const baseline=(await db.query('select enabled,daily_budget_microeur,(select count(*) from private.ai_requests) reservations from private.ai_settings')).rows[0];assert.equal(baseline.enabled,false);assert.equal(Number(baseline.daily_budget_microeur),0);assert.equal(Number(baseline.reservations),51);
  assert.equal((await db.query('select email_enabled or push_enabled external from private.notification_settings')).rows[0].external,false);
  const privacy=(await db.query("select strpos(pg_get_functiondef('private.notification_tick()'::regprocedure),'''apikey''')=0 as signed_only")).rows[0];assert.equal(privacy.signed_only,true);
  const r=await fetch(url+'/functions/v1/notification-worker',{method:'POST',headers:{apikey:env.SUPABASE_DEV_SECRET_KEY!},body:'{}'});assert.equal(r.status,200,'Authenticated worker preflight');
  await db.query('begin');
  const existing=await db.query("select id,decrypted_secret=$1 as matches from vault.decrypted_secrets where name='rantelio_notification_worker_key'",[env.SUPABASE_DEV_SECRET_KEY]);
  if(existing.rows.length)assert.equal(existing.rows[0].matches,true,'Existing scheduler credential mismatch; do not silently replace');
  else await db.query("select vault.create_secret($1,'rantelio_notification_worker_key','Rantelio development worker only; server-side key')",[env.SUPABASE_DEV_SECRET_KEY]);
  await db.query('update private.notification_settings set scheduler_enabled=true');await db.query('commit');console.log('Pinned development in-app scheduler enabled. Email/push flags remain disabled; no credentials printed.');
 }
}catch{await db.query('rollback');console.error('Development scheduler action failed; credentials suppressed.');process.exitCode=1;}
finally{await db.end();}
