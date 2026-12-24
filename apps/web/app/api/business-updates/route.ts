import {businessUpdateCommandSchema,businessUpdatesSchema} from '@rantelio/contracts';
import {authOrigin,serverAuth} from '../../../src/auth/server';
import {readInsightsJson} from '../../../src/insights/read-json';
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie, Origin'}});
export async function POST(request:Request){
 if(request.headers.get('origin')!==authOrigin()||request.headers.get('content-type')?.split(';')[0]!=='application/json')return reply({error:'FORBIDDEN'},403);
 try{
  const command=businessUpdateCommandSchema.safeParse(await readInsightsJson(request));if(!command.success)return reply({error:'VALIDATION'},400);
  const client=await serverAuth();if(!client)return reply({error:'UNAVAILABLE'},503);
  const result=await client.rpc('business_update_review',{payload:command.data});
  if(result.error)return reply({error:result.error.code==='PGRST202'?'SCHEMA_REQUIRED':result.error.message==='RATE_LIMITED'?'RATE_LIMITED':result.error.code==='42501'?'FORBIDDEN':'STALE_STATE'},result.error.code==='PGRST202'?503:result.error.message==='RATE_LIMITED'?429:result.error.code==='42501'?403:409);
  return reply({data:command.data.operation==='changes'?businessUpdatesSchema.parse(result.data):result.data});
 }catch{return reply({error:'UNAVAILABLE'},503);}
}
