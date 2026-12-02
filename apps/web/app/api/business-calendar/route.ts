import {businessCalendarRequestSchema} from '@rantelio/contracts';
import {businessCalendarRequest,BookingError} from '@rantelio/api-client';
import {authOrigin,serverAuth} from '../../../src/auth/server';
export const dynamic='force-dynamic';
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie, Origin'}});
export async function POST(request:Request){
 if(request.headers.get('origin')!==authOrigin()||request.headers.get('content-type')?.split(';')[0]!=='application/json')return reply({error:'FORBIDDEN'},403);
 try{
  const reader=request.body?.getReader();if(!reader)return reply({error:'VALIDATION'},400);
  let bytes=0,raw='';const decoder=new TextDecoder();
  for(;;){const {value,done}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>16384){await reader.cancel();return reply({error:'VALIDATION'},413);}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();
  const parsed=businessCalendarRequestSchema.safeParse(JSON.parse(raw));if(!parsed.success)return reply({error:'VALIDATION'},400);
  const client=await serverAuth();if(!client)return reply({error:'TEMPORARY_FAILURE'},503);
  return reply({data:await businessCalendarRequest(client,parsed.data,request.signal)});
 }catch(e){const code=e instanceof BookingError?e.code:e instanceof SyntaxError?'VALIDATION':'TEMPORARY_FAILURE';return reply({error:code},code==='UNAUTHENTICATED'?401:code==='FORBIDDEN'?403:code==='VALIDATION'?400:409);}
}
