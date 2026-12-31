import {z} from 'zod';
import {adminCommandSchema} from '@rantelio/contracts';
import type {Json} from '@rantelio/contracts';
import {authOrigin,serverAuth} from '../../../src/auth/server';
import {readInsightsJson} from '../../../src/insights/read-json';
export const dynamic='force-dynamic';
const mfa=z.discriminatedUnion('operation',[
 z.object({operation:z.literal('mfaStatus'),expectedActorId:z.uuid()}).strict(),
 z.object({operation:z.literal('mfaEnroll'),expectedActorId:z.uuid()}).strict(),
 z.object({operation:z.literal('mfaVerify'),expectedActorId:z.uuid(),factorId:z.uuid(),code:z.string().regex(/^\d{6}$/)}).strict(),
]);
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie, Origin'}});
export async function POST(request:Request){
 if(request.headers.get('origin')!==authOrigin()||request.headers.get('content-type')?.split(';')[0]!=='application/json')return reply({error:'FORBIDDEN'},403);
 try{
  if(Number(request.headers.get('content-length')??0)>10000)return reply({error:'VALIDATION'},413);
  const input=await readInsightsJson(request);const parsed=adminCommandSchema.safeParse(input);const mf=mfa.safeParse(input);
  if(!parsed.success&&!mf.success)return reply({error:'VALIDATION'},400);
  const client=await serverAuth();if(!client)return reply({error:'UNAVAILABLE'},503);
  const expected=parsed.success?parsed.data.expectedActorId:mf.success?mf.data.expectedActorId:null;
  const {data:{user},error}=await client.auth.getUser();if(error||!user||user.id!==expected)return reply({error:'FORBIDDEN'},403);
  if(mf.success){
   const gate=await client.rpc('admin_console',{payload:{operation:'access',expectedActorId:user.id}});if(gate.error)return gate.error.message==='RATE_LIMITED'?reply({error:'RATE_LIMITED'},429):reply({error:'FORBIDDEN'},403);
   if(mf.data.operation==='mfaStatus'){
    const factors=await client.auth.mfa.listFactors();if(factors.error)return reply({error:'UNAVAILABLE'},409);
    return reply({data:{...gate.data as object,factors:factors.data.totp.map(f=>({id:f.id,status:f.status}))}});
   }
   if(mf.data.operation==='mfaEnroll'){
    const factors=await client.auth.mfa.listFactors();if(factors.error||factors.data.totp.some(f=>f.status==='verified'))return reply({error:'POLICY_VIOLATION'},409);
    // Resume an interrupted enrollment instead of accumulating factors.
    for(const f of factors.data.all.filter(f=>f.factor_type==='totp'&&f.status==='unverified')){
     const removed=await client.auth.mfa.unenroll({factorId:f.id});
     if(removed.error)return reply({error:'UNAVAILABLE'},409);
    }
    const r=await client.auth.mfa.enroll({factorType:'totp',friendlyName:'Rantelio administration'});
    return r.error?reply({error:'UNAVAILABLE'},409):reply({data:{factorId:r.data.id,qr:r.data.totp.qr_code,secret:r.data.totp.secret}});
   }
   const r=await client.auth.mfa.challengeAndVerify({factorId:mf.data.factorId,code:mf.data.code});
   return r.error?reply({error:'INVALID_CODE'},409):reply({data:{accepted:true}});
  }
  const r=await client.rpc('admin_console',{payload:parsed.data as Json});
  return r.error?reply({error:['FORBIDDEN','STALE_STATE','POLICY_VIOLATION','VALIDATION','RATE_LIMITED'].includes(r.error.message)?r.error.message:'UNAVAILABLE'},r.error.message==='RATE_LIMITED'?429:r.error.code==='42501'?403:409):reply({data:r.data});
 }catch(e){return e instanceof Error&&e.message==='TOO_LARGE'?reply({error:'VALIDATION'},413):e instanceof SyntaxError?reply({error:'VALIDATION'},400):reply({error:'UNAVAILABLE'},409);}
}
