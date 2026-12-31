/** Read-only hosted comparison. Does not repair history, apply proposals or execute migration files. */
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
type Fingerprint={schema:string;name:string;args:string;checksum:string;definer:boolean;settings:string[]|null;anon:boolean;authenticated:boolean;service:boolean};
const key=(f:Fingerprint)=>`${f.schema}.${f.name}(${f.args})`;
export function compareFunctions(expected:Fingerprint[],actual:Fingerprint[]){
 const indexed=new Map(actual.map(f=>[key(f),f]));
 return expected.flatMap(f=>{const current=indexed.get(key(f));return !current||JSON.stringify(current)!==JSON.stringify(f)?[key(f)]:[];}).concat(actual.filter(f=>!expected.some(e=>key(e)===key(f))).map(key));
}
export async function reconcile(){
 const {hostedDb,onboardingProject}=await import('./onboarding-hosted-support.ts'),db=hostedDb();await db.connect();
 try{
  await db.query('begin read only');
  const baseline=JSON.parse(readFileSync('docs/evidence/production-readiness/hosted-catalog.json','utf8'));
  const old=JSON.parse(readFileSync('docs/evidence/production-readiness/sql-manifest.json','utf8'));
  const actual=(await db.query<Fingerprint>(`select n.nspname schema,p.proname name,pg_get_function_identity_arguments(p.oid) args,md5(pg_get_functiondef(p.oid)) checksum,
   p.prosecdef definer,p.proconfig settings,has_function_privilege('anon',p.oid,'execute') anon,has_function_privilege('authenticated',p.oid,'execute') authenticated,has_function_privilege('service_role',p.oid,'execute') service
   from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') order by 1,2,3`)).rows;
  const ledger=(await db.query('select version,name from supabase_migrations.schema_migrations order by version')).rows;
  const changed=compareFunctions(baseline.functions,actual);
  const rls=(await db.query(`select n.nspname schema,c.relname "table",c.relrowsecurity rls,has_table_privilege('anon',c.oid,'select') anon,
   (has_table_privilege('authenticated',c.oid,'insert') or has_table_privilege('authenticated',c.oid,'update') or has_table_privilege('authenticated',c.oid,'delete')) "authenticatedWrite"
   from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relkind='r' and n.nspname in ('public','private') order by 1,2`)).rows;
  const sorted=(items:unknown[])=>items.map(x=>JSON.stringify(x)).sort();
  // Compare exact property values independent of catalog row order.
  const normalized=(items:Record<string,unknown>[])=>sorted(items.map(x=>Object.fromEntries(Object.entries(x).sort(([a],[b])=>a.localeCompare(b)))));
  const rlsUnchanged=JSON.stringify(normalized(baseline.rls))===JSON.stringify(normalized(rls));
  const constraints=(await db.query(`select conname name,conrelid::regclass::text "table",pg_get_constraintdef(oid) definition from pg_constraint where connamespace in ('public'::regnamespace,'private'::regnamespace)`)).rows;
  const constraintsUnchanged=JSON.stringify(normalized(JSON.parse(readFileSync('docs/evidence/production-readiness/constraints-baseline.json','utf8')).constraints))===JSON.stringify(normalized(constraints));
  const policyBaseline=JSON.parse(readFileSync('docs/evidence/production-readiness/policies-baseline.json','utf8'));
  const policies=(await db.query("select cmd,qual,roles::text[] roles,tablename,permissive,policyname,schemaname,with_check from pg_policies where schemaname in ('public','private','storage')")).rows;
  const policiesUnchanged=JSON.stringify(normalized(policyBaseline.policies))===JSON.stringify(normalized(policies));
  const buckets=(await db.query(`select id,public,file_size_limit::integer "fileSizeLimit",allowed_mime_types "allowedMimeTypes" from storage.buckets where id='business-media'`)).rows;
  const bucketsUnchanged=JSON.stringify(normalized(baseline.buckets))===JSON.stringify(normalized(buckets));
  const ledgerUnchanged=JSON.stringify(ledger)===JSON.stringify(old.recordedMigrations);
  const checksum=(path:string)=>({path,sha256:createHash('sha256').update(readFileSync(path)).digest('hex')});
  const migrations=readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql')).sort().map(f=>({...checksum(`supabase/migrations/${f}`),recorded:ledger.some(row=>row.version===f.split('_')[0])}));
  const proposals=readdirSync('supabase/proposals').filter(f=>f.endsWith('.sql')).sort().map(f=>checksum(`supabase/proposals/${f}`));
  const migrationsUnchanged=migrations.length===old.localMigrations.length&&migrations.every(m=>old.localMigrations.some((old:{path:string;sha256:string;recorded:boolean})=>old.path===m.path&&old.sha256===m.sha256&&old.recorded===m.recorded));
  const unrecorded=migrations.filter(m=>!m.recorded).map(m=>m.path);
  const pending=(await db.query("select to_regprocedure('public.recover_business_media_upload(uuid,uuid,uuid,uuid,text,uuid,text,boolean)') is not null recovery,to_regprocedure('public.claim_media_cleanup(integer)') is not null cleanup")).rows[0];
  const overlap=(await db.query("select pg_get_constraintdef(oid) definition from pg_constraint where conname='appointments_no_overlap'")).rows[0]?.definition;
  await db.query('rollback');
  const result={capturedAt:new Date().toISOString(),project:onboardingProject,readOnly:true,changedFunctions:changed,rlsUnchanged,ledgerUnchanged,migrationsUnchanged,constraintsUnchanged,policiesUnchanged,bucketsUnchanged,recordedMigrations:ledger.length,localMigrations:migrations.length,unrecordedAlreadyInstalled:unrecorded,pendingCapabilities:pending,overlapConstraint:overlap,passed:changed.length===0&&rlsUnchanged&&ledgerUnchanged&&migrationsUnchanged&&constraintsUnchanged&&policiesUnchanged&&bucketsUnchanged,historyRepairPerformed:false};
  writeFileSync('docs/evidence/production-readiness/schema-reconciliation.json',JSON.stringify(result,null,2)+'\n');
  writeFileSync('docs/evidence/production-readiness/remediation-sql-manifest.json',JSON.stringify({capturedAt:result.capturedAt,readOnly:true,migrations,proposals},null,2)+'\n');
  if(!result.passed)throw Error('HOSTED_SCHEMA_DRIFT');return result;
 }finally{await db.end();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{const result=await reconcile();console.log(`Read-only schema reconciliation passed: ${result.recordedMigrations} recorded/${result.localMigrations} local; no history repaired.`);}
 catch{console.error('Read-only schema reconciliation blocked; inspect sanitized evidence. No SQL applied.');process.exitCode=1;}
}
