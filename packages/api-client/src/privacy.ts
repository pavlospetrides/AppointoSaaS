import {z} from 'zod';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Database,PrivacyCommand,PrivacyAdminCommand} from '@rantelio/contracts';
import {privacyCommandSchema,privacyAdminCommandSchema,privacyRequestPageSchema,privacyExportPageSchema,privacyAcceptedSchema,privacyDeletionSchema,privacyRetentionSchema,privacyCategories} from '@rantelio/contracts';
export const privacyResults={requests:privacyRequestPageSchema,submit:privacyAcceptedSchema,export:privacyExportPageSchema,completeExport:privacyAcceptedSchema,acknowledge:privacyAcceptedSchema};
export const privacyAdminResults={queue:privacyRequestPageSchema,review:privacyAcceptedSchema,executeDeletion:z.union([privacyDeletionSchema,privacyAcceptedSchema]),retentionDryRun:privacyRetentionSchema};
export type PrivacyResult<O extends PrivacyCommand['operation']>=z.infer<(typeof privacyResults)[O]>;
export type PrivacyTransport=<Q extends PrivacyCommand>(query:Q,signal?:AbortSignal)=>Promise<PrivacyResult<Q['operation']>>;
const safeErrors=['RECENT_AUTH_REQUIRED','FORBIDDEN','STALE_STATE','POLICY_VIOLATION','RATE_LIMITED','EXPORT_EXPIRED','EXPORT_LIMIT','DELETION_BLOCKED','VALIDATION'];
export function privacyError(message?:string){if(message==='OPERATIONAL_RESPONSIBILITIES')return 'DELETION_BLOCKED';if(message==='EXPORT_TOO_LARGE')return 'EXPORT_LIMIT';return safeErrors.includes(message??'')?message!:'PRIVACY_UNAVAILABLE';}
export async function privacyAccount<Q extends PrivacyCommand>(client:SupabaseClient<Database>,query:Q,signal?:AbortSignal):Promise<PrivacyResult<Q['operation']>>{
 const payload=privacyCommandSchema.parse(query);let rpc=client.rpc('privacy_account',{payload});if(signal)rpc=rpc.abortSignal(signal);const r=await rpc;if(r.error)throw Error(privacyError(r.error.message));return privacyResults[payload.operation].parse(r.data) as PrivacyResult<Q['operation']>;
}
export async function privacyAdmin(client:SupabaseClient<Database>,query:PrivacyAdminCommand){const payload=privacyAdminCommandSchema.parse(query);const r=await client.rpc('privacy_admin',{payload});if(r.error)throw Error(privacyError(r.error.message));return privacyAdminResults[payload.operation].parse(r.data);}
// UTF-8 byte length without TextEncoder, which is not guaranteed in React Native.
export function privacyBytes(text:string){let bytes=0;for(const c of text){const n=c.codePointAt(0)!;bytes+=n<=0x7f?1:n<=0x7ff?2:n<=0xffff?3:4;}return bytes;}
export async function downloadPrivacyExport(transport:PrivacyTransport,expectedActorId:string,requestId:string,signal?:AbortSignal){
 const categories=[];let total=0;
 for(const category of privacyCategories){
  let offset=0;const pages=[];
  for(;;){
   if(signal?.aborted)throw Error('PRIVACY_UNAVAILABLE');
   const page=privacyExportPageSchema.parse(await transport({operation:'export',expectedActorId,requestId,category,offset},signal));
   const size=privacyBytes(JSON.stringify(page));total+=size;
   if(size>1048576||total>4*1048576||page.category!==category)throw Error('EXPORT_LIMIT');
   pages.push(page);if(page.nextOffset===null)break;
   if(page.nextOffset<=offset||page.nextOffset>10000)throw Error('EXPORT_LIMIT');offset=page.nextOffset;
  }
  categories.push({category,pages});
 }
 if(signal?.aborted)throw Error('PRIVACY_UNAVAILABLE');
 const json=JSON.stringify({format:'rantelio-personal-data-v1',categories});
 if(privacyBytes(json)>4*1048576)throw Error('EXPORT_LIMIT');return json;
}
