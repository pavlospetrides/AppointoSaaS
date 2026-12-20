import {z} from 'zod';
import {onboardingOperationSchema} from '@rantelio/contracts';
import {loadOnboarding,saveOnboardingOperation} from '@rantelio/api-client';
import {authOrigin,serverAuth} from '../../../src/auth/server';
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(request:Request){
 const id=z.uuid().safeParse(new URL(request.url).searchParams.get('businessId'));
 if(!id.success)return reply({error:'VALIDATION'},400);
 try{const client=await serverAuth();if(!client)return reply({error:'UNAVAILABLE'},503);return reply(await loadOnboarding(client,id.data));}catch{return reply({error:'UNAVAILABLE'},503);}
}
export async function POST(request:Request){
 if(request.headers.get('origin')!==authOrigin()||request.headers.get('content-type')?.split(';')[0]!=='application/json')return reply({error:'FORBIDDEN'},403);
 try{
  const reader=request.body?.getReader();if(!reader)return reply({error:'VALIDATION'},400);
  let raw='',size=0;const decoder=new TextDecoder();
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>280000){await reader.cancel();return reply({error:'VALIDATION'},413);}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();
  const input=onboardingOperationSchema.safeParse(JSON.parse(raw));if(!input.success)return reply({error:'VALIDATION'},400);
  const client=await serverAuth();if(!client)return reply({error:'UNAVAILABLE'},503);
  return reply(await saveOnboardingOperation(client,input.data));
 }catch(error){const code=error instanceof Error?error.message:'';const rejected=['ONBOARDING_VALIDATION','ONBOARDING_FORBIDDEN','RESERVATION_CONFLICT'].includes(code);return reply({error:code==='IDEMPOTENCY_CONFLICT'?code:rejected?code:'SAVE_FAILED'},error instanceof SyntaxError||code==='ONBOARDING_VALIDATION'?400:code==='ONBOARDING_FORBIDDEN'?403:code==='RESERVATION_CONFLICT'?409:503);}
}
