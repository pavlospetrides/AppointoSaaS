/** Founder-approved D022 installation guard and read-only preservation ledger. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import process from 'node:process';
import {hostedDb,protectedSnapshot,canonicalSnapshot} from './onboarding-hosted-support.ts';
const migration='20261214120000_business_setup_preferences.sql',checksum='63ae243bc4dbed0d86ecc0f61b76c79c427f592b27809c6f30389c082679e796',baseline='.tools/d022-hosted-before.json',directory='docs/evidence/d022-hosted';
assert.equal(createHash('sha256').update(readFileSync('supabase/migrations/'+migration)).digest('hex'),checksum);
const db=hostedDb();await db.connect();
try{
 const history=(await db.query('select version,name from supabase_migrations.schema_migrations order by version')).rows;
 const data=await protectedSnapshot(db),canonical=await canonicalSnapshot(db);
 const functions=(await db.query("select p.oid::regprocedure::text signature,md5(pg_get_functiondef(p.oid)) hash,coalesce(p.proacl::text,'') acl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and p.prokind in ('f','p') order by 1")).rows;
 const policies=(await db.query("select schemaname,tablename,policyname,roles,cmd,qual,with_check from pg_policies where schemaname in ('public','private') order by 1,2,3")).rows;
 const tables=(await db.query("select n.nspname schema,c.relname name,c.relrowsecurity rls,c.relforcerowsecurity forced,coalesce(c.relacl::text,'') acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relkind='r' and n.nspname in ('public','private') order by 1,2")).rows;
 const quotas=(await db.query('select * from private.abuse_windows order by scope,subject,window_start')).rows.map(row=>({...row,expires_at:new Date(row.expires_at).toISOString()}));
 const ai=(await db.query('select enabled,daily_budget_microeur::text budget,(select count(*)::integer from private.ai_requests) reservations from private.ai_settings where singleton')).rows[0];assert.deepEqual(ai,{enabled:false,budget:'0',reservations:51});
 mkdirSync(directory,{recursive:true});
 if(process.argv[2]==='--before'){
  assert.ok(!existsSync(baseline),'Never overwrite the original baseline');assert.equal(history.length,54);assert.ok(!data['private.business_setup_preferences']);
  const pending=readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql')&&!history.some(row=>row.version===f.slice(0,14)));assert.deepEqual(pending,[migration]);
  writeFileSync(baseline,JSON.stringify({project:'pdraombytacqqseueuvf',checksum,history,data,canonical,functions,policies,tables,quotas,ai},null,2)+'\n');
  writeFileSync(directory+'/preflight.json',JSON.stringify({project:'pdraombytacqqseueuvf',migration,checksum,historyBefore:54,onlyPending:pending,protectedTables:Object.keys(data).length,canonicalDefinitions:canonical.length,originalFunctionsAndAcls:functions.length,policies:policies.length,ai},null,2)+'\n');
  process.stdout.write('Exact checksum/project, sole pending migration and protected baselines captured.\n');
 }else if(['--installed','--final'].includes(process.argv[2]??'')){
  const before=JSON.parse(readFileSync(baseline,'utf8'));assert.deepEqual(history.slice(0,-1),before.history);assert.deepEqual(history.at(-1),{version:'20261214120000',name:'business_setup_preferences'});assert.equal(history.length,55);
  assert.deepEqual(canonical,before.canonical);assert.deepEqual(policies,before.policies);for(const original of before.functions)assert.deepEqual(functions.find(row=>row.signature===original.signature),original);assert.equal(functions.length,before.functions.length+7);
  for(const original of before.tables)assert.deepEqual(tables.find(row=>row.schema===original.schema&&row.name===original.name),original);assert.equal(tables.length,before.tables.length+1);
  const unchanged=Object.keys(before.data).filter(name=>name!=='private.abuse_windows');for(const name of unchanged)assert.deepEqual(data[name],before.data[name],name);assert.equal(data['private.business_setup_preferences']?.count,0);
  const originalQuotas=new Map<string,Record<string,unknown>>(before.quotas.map((row:Record<string,unknown>)=>[JSON.stringify([row.scope,row.subject,row.window_start]),row])),increments=[];
  for(const row of quotas){const key=JSON.stringify([row.scope,row.subject,row.window_start]),old=originalQuotas.get(key);if(row.scope==='marketplace'&&row.subject==='anonymous'){if(old){assert.ok(row.units>=Number(old.units));assert.deepEqual({...row,units:old.units},old);}if(!old||row.units!==old.units)increments.push({scope:row.scope,subject:row.subject,windowStart:row.window_start,before:old?.units??0,after:row.units,added:!old});}else assert.deepEqual(row,old);originalQuotas.delete(key);}assert.equal(originalQuotas.size,0);
  if(process.argv[2]==='--installed')assert.deepEqual(data['private.abuse_windows'],before.data['private.abuse_windows']);
  const originalQuotaHash=(await db.query("select count(*)::integer count,md5(coalesce(string_agg(to_jsonb(t)::text,'' order by to_jsonb(t)::text),'')) hash from private.abuse_windows t where not (scope='marketplace' and subject='anonymous' and window_start::text=any($1::text[]))",[increments.filter(row=>row.added).map(row=>String(row.windowStart))])).rows[0];if(increments.every(row=>row.added))assert.deepEqual(originalQuotaHash,before.data['private.abuse_windows']);
  const result={originalQuotaRows:before.quotas.length,finalQuotaRows:quotas.length,originalQuotaHashMatches:JSON.stringify(originalQuotaHash)===JSON.stringify(before.data['private.abuse_windows']),project:before.project,migration,checksum,historyBefore:54,historyAfter:55,originalTablesUnchanged:unchanged.length,originalFunctionsAndAclsUnchanged:before.functions.length,canonicalDefinitionsUnchanged:canonical.length,originalTableSecurityUnchanged:before.tables.length,originalPoliciesUnchanged:policies.length,anonymousQuotaIncrements:increments,newPreferencesRows:0,ai};
  writeFileSync(directory+(process.argv[2]==='--installed'?'/installation.json':'/final-preservation.json'),JSON.stringify(result,null,2)+'\n');process.stdout.write(JSON.stringify(result)+'\n');
 }else throw Error('Use --before, --installed or --final');
}finally{await db.end();}
