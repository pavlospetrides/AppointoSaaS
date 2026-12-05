import {insightsCommandSchema} from '@rantelio/contracts';
import type {Json} from '@rantelio/contracts';
import {authOrigin,serverAuth} from '../../../src/auth/server';
import {readInsightsJson} from '../../../src/insights/read-json';
export const dynamic='force-dynamic';
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie, Origin'}});
export async function POST(request:Request){
 if(request.headers.get('origin')!==authOrigin()||request.headers.get('content-type')?.split(';')[0]!=='application/json')return reply({error:'FORBIDDEN'},403);
 try{
  if(Number(request.headers.get('content-length')??0)>10000)return reply({error:'VALIDATION'},413);
  const q=insightsCommandSchema.safeParse(await readInsightsJson(request));if(!q.success)return reply({error:'VALIDATION'},400);
  const client=await serverAuth();if(!client)return reply({error:'UNAVAILABLE'},503);
  const {data:{user},error}=await client.auth.getUser();if(error||!user||user.id!==q.data.expectedActorId)return reply({error:'FORBIDDEN'},403);
  const r=await client.rpc('business_insights',{payload:q.data as Json});
  return r.error?reply({error:r.error.code==='42501'?'FORBIDDEN':'UNAVAILABLE'},r.error.code==='42501'?403:409):reply({data:r.data});
 }catch(e){return e instanceof Error&&e.message==='TOO_LARGE'?reply({error:'VALIDATION'},413):e instanceof SyntaxError?reply({error:'VALIDATION'},400):reply({error:'UNAVAILABLE'},409);}
}
