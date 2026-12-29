import 'server-only';
import {createClient} from '@supabase/supabase-js';
import type {Database} from '@rantelio/contracts';
import {publicAuthConfig} from '@rantelio/api-client';
import {authOrigin,serverAuth} from './server';
import {mutationOriginPolicy} from './origin-policy';
/** Native bearer transport never borrows browser cookies or service credentials. */
export async function requestClient(request?:Request){
 const authorization=request?.headers.get('authorization');if(!authorization)return serverAuth();
 if(!/^Bearer [A-Za-z0-9._-]{20,8192}$/.test(authorization))throw Error('FORBIDDEN');
 const config=publicAuthConfig(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,process.env.NEXT_PUBLIC_APP_ENV??'development');if(!config)throw Error('UNAVAILABLE');
 return createClient<Database>(config.url,config.key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{headers:{Authorization:authorization},fetch:(input,init)=>fetch(input,{...init,cache:'no-store',signal:init?.signal?AbortSignal.any([init.signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000)})}});
}
const approvedNativeOrigin=(origin:string)=>origin===process.env.EXPO_WEB_ORIGIN||process.env.NODE_ENV==='development'&&['http://localhost:8083','http://127.0.0.1:8083'].includes(origin);
export function mutationOriginDecision(request:Request){return mutationOriginPolicy(request,authOrigin(),process.env.EXPO_WEB_ORIGIN,process.env.NODE_ENV==='development');}
export function trustedMutation(request:Request){return mutationOriginDecision(request).allowed;}
export function nativeCors(request:Request):Record<string,string>{const origin=request.headers.get('origin');return origin&&approvedNativeOrigin(origin)?{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET,POST,DELETE,OPTIONS','Access-Control-Allow-Headers':'Authorization,Content-Type,X-Media-Trace','Vary':'Origin'}:{};}
export async function nativeResponse(request:Request,handler:(request:Request)=>Promise<Response>){const headers=nativeCors(request);if(request.method==='OPTIONS')return new Response(null,{status:Object.keys(headers).length?204:403,headers});const response=await handler(request);for(const [key,value]of Object.entries(headers))response.headers.set(key,value);return response;}
