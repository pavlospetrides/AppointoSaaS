/** Pinned development inspection and explicit rollback-only ACL validation. Never installs SQL. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {hostedDb,onboardingProject} from './onboarding-hosted-support.ts';
const db=hostedDb();
try{
 await db.connect();
 const snapshot=async()=>({function:(await db.query("select pg_get_functiondef('public.rls_auto_enable()'::regprocedure) definition,proacl::text acl from pg_proc where oid='public.rls_auto_enable()'::regprocedure")).rows,eventTriggers:(await db.query('select oid,evtname,evtevent,evtenabled,evtfoid,evttags from pg_event_trigger order by oid')).rows,history:(await db.query('select version,name from supabase_migrations.schema_migrations order by version')).rows});
 const before=await snapshot(),checks:string[]=[];
 assert.match(before.function[0].definition,/RETURNS event_trigger/);checks.push('Installed helper is an event-trigger function, not an intended application RPC');
 if(process.argv.includes('--rollback')){
  const sql=readFileSync('supabase/proposals/restrict-event-trigger-execution.sql','utf8').replace(/^begin;$/m,'').replace(/^commit;$/m,'');
  await db.query('begin');
  try{
   await db.query(sql);const grants=(await db.query("select has_function_privilege('anon','public.rls_auto_enable()','EXECUTE') anon,has_function_privilege('authenticated','public.rls_auto_enable()','EXECUTE') authenticated,has_function_privilege('service_role','public.rls_auto_enable()','EXECUTE') service")).rows[0];assert.equal(grants.anon,false);assert.equal(grants.authenticated,false);assert.equal(grants.service,true);checks.push('Proposal denies anon/authenticated execution and retains existing service grant');
   const name=`__rantelio_security_${randomUUID().replaceAll('-','')}`;await db.query(`create table public.${name}(id integer)`);const table=(await db.query('select relrowsecurity from pg_class where oid=$1::regclass',[`public.${name}`])).rows[0];assert.equal(table.relrowsecurity,true);checks.push('Existing event trigger still automatically enables RLS after revoke');
  }finally{await db.query('rollback');}
  assert.deepEqual(await snapshot(),before);checks.push('Rollback preserves installed helper body/ACL, event triggers and migration history');
 }
 mkdirSync('docs/evidence/product-readiness',{recursive:true});writeFileSync('docs/evidence/product-readiness/security-rollback.json',JSON.stringify({project:onboardingProject,rollbackOnly:true,checks},null,2)+'\n');process.stdout.write(JSON.stringify({checks:checks.length,rollbackOnly:true})+'\n');
}finally{await db.end();}
