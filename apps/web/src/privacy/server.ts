import {environmentServerKey} from '../security/environment';
import 'server-only';
import {createClient} from '@supabase/supabase-js';
import type {Database} from '@rantelio/contracts';
import {privacyCommandSchema,privacyAdminCommandSchema} from '@rantelio/contracts';
import {publicAuthConfig,privacyAccount,privacyAdmin,privacyError} from '@rantelio/api-client';
import {authOrigin,serverAuth} from '../auth/server';
import {readBoundedJson} from '../http/read-json';
import {executeReviewedDeletion} from './deletion';
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie, Origin','X-Content-Type-Options':'nosniff'}});
export async function privacyRoute(request:Request,admin=false){
 if(request.headers.get('origin')!==authOrigin()||request.headers.get('content-type')?.split(';')[0]!=='application/json')return reply({error:'FORBIDDEN'},403);
 try{
 const raw=await readBoundedJson(request);const payload=(admin?privacyAdminCommandSchema:privacyCommandSchema).safeParse(raw);if(!payload.success)return reply({error:'VALIDATION'},400);
 const client=await serverAuth();if(!client)return reply({error:'PRIVACY_UNAVAILABLE'},503);
 const {data:{user},error}=await client.auth.getUser();if(error||!user||user.id!==payload.data.expectedActorId)return reply({error:'FORBIDDEN'},403);
 if(admin){const query=privacyAdminCommandSchema.parse(payload.data);if(query.operation!=='executeDeletion')return reply({data:await privacyAdmin(client,query)});
 const data=await executeReviewedDeletion(()=>privacyAdmin(client,query),async(target,soft)=>{const r=await service().auth.admin.deleteUser(target,soft);if(r.error)throw Error('PRIVACY_UNAVAILABLE');},async(requestId,executionId)=>{const r=await service().rpc('finish_privacy_deletion',{request:requestId,execution:executionId});if(r.error)throw Error('PRIVACY_UNAVAILABLE');return r.data;});return reply({data});}
 return reply({data:await privacyAccount(client,privacyCommandSchema.parse(payload.data))});
 }catch(error){const message=error instanceof Error?error.message:'';return reply({error:privacyError(message)},message==='TOO_LARGE'?413:message==='FORBIDDEN'?403:409);}
}
function service(){const config=publicAuthConfig(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,process.env.NEXT_PUBLIC_APP_ENV??'development');const secret=environmentServerKey();if(!config||!secret)throw Error('PRIVACY_UNAVAILABLE');return createClient<Database>(config.url,secret,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:'no-store',signal:init?.signal?AbortSignal.any([init.signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000)})}});}
