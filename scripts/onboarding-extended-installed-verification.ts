/** Catalog inspection only. Never executes migration text or changes schema/history. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import process from 'node:process';
import type pg from 'pg';
import {hostedDb} from './onboarding-hosted-support.ts';
export const extendedMigration='20261215072705_owner_extended_professional_hours.sql';
export const extendedChecksum='b7181499fa24b1094d3ca6d9b01a81f77ca6a9baee2451756a14f197e205def2';
export const installedEvidence='docs/evidence/d022-installed-extended';
const normalized=(value:string)=>value.replace(/\r\n/g,'\n').trim();
const source=(file:string)=>readFileSync('supabase/migrations/'+file,'utf8').replace(/\r\n/g,'\n');
function body(sql:string,name:string){const at=sql.toLowerCase().indexOf('function '+name.toLowerCase()+'(');assert.ok(at>=0,name);const begin=sql.indexOf('$$',at),end=sql.indexOf('$$',begin+2);assert.ok(begin>=0&&end>begin,name);return sql.slice(begin+2,end);}
export async function verifyExtendedInstallation(db:pg.Client){
 const sql=source(extendedMigration),checks:string[]=[];
 assert.equal(createHash('sha256').update(readFileSync('supabase/migrations/'+extendedMigration)).digest('hex'),extendedChecksum);
 const check=(condition:unknown,label:string)=>{assert.ok(condition,label);checks.push(label);};
 await db.query('begin read only');
 try{
  const history=(await db.query('select version,name from supabase_migrations.schema_migrations order by version')).rows;
  const staticNames=['staff_schedule_intervals','schedule_is_authorized','validate_schedule_authorizations','availability_working_windows','save_onboarding_schedules'];
  const names=[...staticNames,'availability_raw_working_windows','replace_weekly_hours_unchecked','replace_weekly_hours','validate_active_staff_hours','get_operational_workspace'];
  const functions=(await db.query<{schema:string;name:string;source:string;signature:string;definer:boolean;config:string[];owner:string}>("select n.nspname schema,p.proname name,p.prosrc source,p.oid::regprocedure::text signature,p.prosecdef definer,p.proconfig config,pg_get_userbyid(p.proowner) owner from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('private','public') and p.proname=any($1)",[names])).rows;
  const get=(name:string)=>{const f=functions.find(f=>f.schema+'.'+f.name===name);assert.ok(f,'Missing installed function '+name);return f;};
  for(const name of staticNames)check(normalized(get('private.'+name).source)===normalized(body(sql,'private.'+name)),'Exact approved installed body: private.'+name);
  const oldParser=body(source('20261201130759_inactive_staff_schedule_clearing.sql'),'public.replace_weekly_hours'),anchor=oldParser.indexOf(' -- A multirange');assert.ok(anchor>0);
  check(normalized(get('private.replace_weekly_hours_unchecked').source)===normalized(oldParser.slice(0,anchor)+'end;'),'Exact original parser retained in inaccessible batch helper');
  check(normalized(get('private.replace_weekly_hours').source)===normalized(oldParser.slice(0,anchor)+' perform private.validate_schedule_authorizations(business);\nend;'),'Standalone edits retain the final authorization guard');
  const oldActive=body(source('20261201130130_staff_reactivation_hours.sql'),'private.validate_active_staff_hours');
  check(normalized(get('private.validate_active_staff_hours').source)===normalized(oldActive.replace('not l.active or not coalesce','not l.active or not private.schedule_is_authorized(h.business_id,h.location_id,h.staff_id) and not coalesce')),'Exact approved active-staff trigger body');
  check(normalized(get('private.availability_raw_working_windows').source)===normalized(body(source('20261201134811_availability_schedule_scan.sql'),'private.availability_working_windows')),'Original DST-aware working-window body retained unchanged');
  const insertion=sql.match(/\$body\$([\s\S]*?)\$body\$/)?.[1];assert.ok(insertion);
  check(normalized(get('public.get_operational_workspace').source)===normalized(body(source('20261201132723_staff_workspace_location_scope.sql'),'public.get_operational_workspace').replace('return result;',insertion)),'Exact owner-only authorization projection');
  check(normalized(get('public.save_onboarding_schedules').source)===normalized(body(source('20261214120000_business_setup_preferences.sql'),'public.save_onboarding_schedules')),'Existing public authenticated RPC wrapper unchanged');
  for(const f of functions.filter(f=>f.schema==='private')){
   check(f.definer===['save_onboarding_schedules','replace_weekly_hours','replace_weekly_hours_unchecked'].includes(f.name),'Expected security mode: '+f.signature);
   check(f.owner==='postgres'&&f.config.includes('search_path=""'),'Pinned owner and empty search_path: '+f.signature);
   const grants=(await db.query('select role,has_function_privilege(role,$1::regprocedure,\'EXECUTE\') allowed from unnest($2::text[]) role',[f.signature,['anon','authenticated','service_role']])).rows;
   check(grants.every(g=>g.allowed===(g.role==='authenticated'&&f.name==='save_onboarding_schedules')),'No direct helper execute privilege: '+f.signature);
  }
  const table=(await db.query("select c.relrowsecurity rls,c.relforcerowsecurity forced from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and c.relname='staff_schedule_authorizations'")).rows[0];
  check(table?.rls&&table.forced,'Private authorization evidence has forced RLS');
  const cols=(await db.query("select attname name,format_type(atttypid,atttypmod) type,attnotnull required,attidentity identity from pg_attribute where attrelid='private.staff_schedule_authorizations'::regclass and attnum>0 and not attisdropped order by attnum")).rows;
  assert.deepEqual(cols.map(c=>[c.name,c.type,c.required,c.identity]),[['id','bigint',true,'a'],['business_id','uuid',true,''],['location_id','uuid',true,''],['staff_id','uuid',true,''],['intervals','jsonb',true,''],['mode','text',true,''],['authorized_by','uuid',true,''],['authorized_at','timestamp with time zone',true,'']]);check(true,'Exact audit columns, nullability and generated identity');
  const constraints=(await db.query("select pg_get_constraintdef(oid) definition from pg_constraint where conrelid='private.staff_schedule_authorizations'::regclass order by conname")).rows.map(r=>r.definition as string);
  check(constraints.filter(c=>c.startsWith('FOREIGN KEY')).length===4&&constraints.some(c=>c.includes('FOREIGN KEY (business_id, location_id)'))&&constraints.some(c=>c.includes('FOREIGN KEY (business_id, staff_id)')),'Tenant-bound foreign keys and author attribution retained');
  const grants=(await db.query("select role,has_table_privilege(role,'private.staff_schedule_authorizations','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') table_access,has_sequence_privilege(role,'private.staff_schedule_authorizations_id_seq','USAGE,SELECT,UPDATE') sequence_access from unnest($1::text[]) role",[['anon','authenticated','service_role']])).rows;
  check(grants.every(g=>!g.table_access&&!g.sequence_access),'Clients cannot directly access approval table or sequence');
  const result={project:'pdraombytacqqseueuvf',migration:extendedMigration,approvedChecksum:extendedChecksum,verification:'read-only catalog and exact body comparison; no DDL or history writes',checks,historyCount:history.length,historyRecorded:history.some(h=>h.version==='20261215072705'),historyNote:history.some(h=>h.version==='20261215072705')?'Installation is recorded in migration history.':'Approved objects are installed, but this manually installed migration is absent from migration history. No history repair was attempted.',functionBodyHashes:functions.map(f=>({signature:f.signature,sha256:createHash('sha256').update(normalized(f.source)).digest('hex')}))};
  await db.query('rollback');return result;
 }catch(error){await db.query('rollback');throw error;}
}
if(process.argv[2]==='--read-only'){
 const db=hostedDb();try{await db.connect();const result=await verifyExtendedInstallation(db);mkdirSync(installedEvidence,{recursive:true});writeFileSync(installedEvidence+'/installation.json',JSON.stringify(result,null,2)+'\n');process.stdout.write(JSON.stringify({checks:result.checks.length,history:result.historyCount,historyRecorded:result.historyRecorded,note:result.historyNote})+'\n');}finally{await db.end();}
}
