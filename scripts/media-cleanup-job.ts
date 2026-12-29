/** Prepared scheduled job. No credential-file loading and no activation on import. */
import {pathToFileURL} from 'node:url';
import {createClient} from '@supabase/supabase-js';
import {verifyEnvironment} from './verify-environment.ts';
export type CleanupPort={claim:()=>Promise<unknown>;remove:(paths:string[])=>Promise<void>;acknowledge:(path:string)=>Promise<void>};
export async function runMediaCleanup(port:CleanupPort){
 const value=await port.claim();
 if(!Array.isArray(value)||value.length>20||value.some(path=>typeof path!=='string'||!/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(path)))throw Error('INVALID_CLEANUP_CLAIM');
 const paths=[...new Set(value as string[])];let processed=0;
 for(const path of paths){await port.remove([path]);await port.acknowledge(path);processed++;}
 return processed;
}
async function main(){
 if(process.env.RANTELIO_MEDIA_CLEANUP_ENABLED!=='true')throw Error('MEDIA_CLEANUP_DISABLED');
 const name=verifyEnvironment('web',process.env);if(name==='development')throw Error('USE_GUARDED_DEVELOPMENT_TOOL');
 const client=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env[`SUPABASE_${name.toUpperCase()}_SECRET_KEY`]!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(input,init)=>fetch(input,{...init,signal:AbortSignal.timeout(20000)})}});
 const processed=await runMediaCleanup({
  claim:async()=>{const r=await client.rpc('claim_media_cleanup',{page_limit:20});if(r.error)throw Error(r.error.code==='PGRST202'?'SCHEMA_REQUIRED':'CLEANUP_CLAIM_FAILED');return r.data;},
  remove:async paths=>{const r=await client.storage.from('business-media').remove(paths);if(r.error)throw Error('STORAGE_CLEANUP_FAILED');},
  acknowledge:async object_path=>{const r=await client.rpc('acknowledge_media_cleanup',{object_path});if(r.error)throw Error('CLEANUP_ACK_FAILED');},
 });
 console.info(JSON.stringify({event:'media_cleanup_complete',environment:name,processed}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)void main().catch(()=>{console.error('Media cleanup job failed; inspect scoped configuration, installed fence and provider health. Values suppressed.');process.exitCode=1;});
