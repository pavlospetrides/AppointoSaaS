import {runWorker,ExpoProvider,ResendProvider} from './worker.ts';
import type {WorkerRpc} from './worker.ts';
import {edgeEndpoint} from '../_shared/environment.ts';
export type WorkerEnvironment=Record<string,string|undefined>;
export async function workerSignature(key:string,timestamp:string,nonce:string){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign']);const signature=await crypto.subtle.sign('HMAC',k,new TextEncoder().encode(`rantelio-notification-worker:${timestamp}:${nonce}`));return Array.from(new Uint8Array(signature),v=>v.toString(16).padStart(2,'0')).join('');}
/** Fixed-size digest comparison avoids early-return secret comparisons. */
async function sameSecret(a:string,b:string){const digest=async(s:string)=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));const [x,y]=await Promise.all([digest(a),digest(b)]);let different=0;for(let i=0;i<x.length;i++)different|=x[i]!^y[i]!;return different===0;}
export function createNotificationHandler(env:WorkerEnvironment,injectedRpc?:WorkerRpc){
 const target=edgeEndpoint(env.RANTELIO_APP_ENV);
 return async(request:Request)=>{
  const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
  if(request.method!=='POST')return reply({error:'METHOD_NOT_ALLOWED'},405);
  const key=env.SUPABASE_SERVICE_ROLE_KEY;
  if(env.SUPABASE_URL!==target||!key)return reply({error:'UNAVAILABLE'},503);
  const supplied=request.headers.get('apikey')??'';
  const timestamp=request.headers.get('x-rantelio-worker-timestamp')??'',nonce=request.headers.get('x-rantelio-worker-nonce')??'',signature=request.headers.get('x-rantelio-worker-signature')??'';
  const direct=supplied.length<=2048&&await sameSecret(supplied,key);
  const signed=!direct&&/^\d{10}$/.test(timestamp)&&/^[a-f0-9-]{36}$/.test(nonce)&&/^[a-f0-9]{64}$/.test(signature)&&Math.abs(Date.now()/1000-Number(timestamp))<=60&&await sameSecret(signature,await workerSignature(key,timestamp,nonce));
  if(!direct&&!signed)return reply({error:'FORBIDDEN'},403);
  if(Number(request.headers.get('content-length')??0)>128)return reply({error:'VALIDATION'},413);
  try{
   const raw=await request.text();if(raw.length>128||raw.trim()!=='{}')return reply({error:'VALIDATION'},400);
   const rpc:WorkerRpc=injectedRpc??(async payload=>{const r=await fetch(`${target}/rest/v1/rpc/notification_worker`,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({payload}),signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('WORKER_RPC');return r.json();});
   if(signed&&await rpc({operation:'admit',nonce})!==true)return reply({error:'REPLAY'},409);
   const email=env.NOTIFICATION_EMAIL_ENABLED==='true'&&env.RESEND_API_KEY&&env.NOTIFICATION_EMAIL_FROM?new ResendProvider(env.RESEND_API_KEY,env.NOTIFICATION_EMAIL_FROM):undefined;
   const push=env.NOTIFICATION_PUSH_ENABLED==='true'&&env.EXPO_ACCESS_TOKEN?new ExpoProvider(env.EXPO_ACCESS_TOKEN):undefined;
   return reply(await runWorker(rpc,{email,push}));
  }catch{return reply({error:'WORKER_UNAVAILABLE'},503);}
 };
}
