/** Offline inventory/hash verification only. No credentials, connection or SQL execution. */
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
type Entry={path:string;sha256:string};
type Manifest={migrations:Entry[];proposals:Entry[];release?:Entry[]};
export function verifySqlRelease(manifest:Manifest,files:Map<string,Uint8Array>){
 const entries=[...manifest.migrations,...manifest.proposals,...(manifest.release??[])];
 const seen=new Set<string>();
 for(const entry of entries){
  if(!/^supabase\/(migrations|proposals|release)\/[a-z0-9_.-]+\.sql$/.test(entry.path)||seen.has(entry.path))throw Error('UNSAFE_OR_DUPLICATE_SQL_PATH');
  seen.add(entry.path);
  const bytes=files.get(entry.path);
  if(!bytes||entry.path.startsWith('supabase/migrations/')!==manifest.migrations.includes(entry))throw Error('SQL_INVENTORY_MISMATCH');
  if(entry.path.startsWith('supabase/release/')!==Boolean(manifest.release?.includes(entry)))throw Error('SQL_INVENTORY_MISMATCH');
  if(!/^[a-f0-9]{64}$/.test(entry.sha256)||createHash('sha256').update(bytes).digest('hex')!==entry.sha256)throw Error('SQL_CHECKSUM_MISMATCH');
 }
 if(files.size!==seen.size)throw Error('SQL_INVENTORY_MISMATCH');
 return {verified:seen.size,execution:'NONE' as const};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const manifest=JSON.parse(readFileSync('docs/evidence/production-readiness/remediation-sql-manifest.json','utf8')) as Manifest;
  manifest.release=JSON.parse(readFileSync('docs/evidence/production-readiness/database-release-preparation.json','utf8')).releaseArtifacts;
  const files=new Map(['migrations','proposals','release'].flatMap(dir=>readdirSync(`supabase/${dir}`).filter(f=>f.endsWith('.sql')).map(f=>{
   const path=`supabase/${dir}/${f}`;return [path,readFileSync(path)] as const;
  })));
  console.log(JSON.stringify(verifySqlRelease(manifest,files)));
 }catch{console.error('SQL release inventory/hash check failed. No SQL executed.');process.exitCode=1;}
}
