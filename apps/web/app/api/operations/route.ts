import { operationalMutationSchema,operationalWorkspaceSchema } from '@rantelio/contracts';
import { listPublicCategories } from '@rantelio/api-client';
import { serverAuth,authOrigin } from '../../../src/auth/server';
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
function failure(error:{code?:string}){const invalid=error.code?.startsWith('22')||error.code?.startsWith('23');return reply({error:invalid?'VALIDATION':'FORBIDDEN'},invalid?400:403);}
export async function GET(request:Request){
 const business=new URL(request.url).searchParams.get('businessId');if(!business||!/^[a-f0-9-]{36}$/i.test(business))return reply({error:'VALIDATION'},400);
 try{const client=await serverAuth();if(!client)return reply({error:'TEMPORARY_FAILURE'},503);
 const [result,categories]=await Promise.all([client.rpc('get_operational_workspace',{business}),listPublicCategories(client)]);
 if(result.error)return failure(result.error);return reply({workspace:operationalWorkspaceSchema.parse(result.data),categories});
 }catch{return reply({error:'TEMPORARY_FAILURE'},503);}
}
export async function POST(request:Request){
 if(request.headers.get('origin')!==authOrigin()||request.headers.get('content-type')?.split(';')[0]!=='application/json')return reply({error:'FORBIDDEN'},403);
 try{
 const reader=request.body?.getReader();if(!reader)return reply({error:'VALIDATION'},400);let raw='';let size=0;const decoder=new TextDecoder();
 for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>64000){await reader.cancel();return reply({error:'VALIDATION'},413);}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();
 const parsed=operationalMutationSchema.safeParse(JSON.parse(raw));if(!parsed.success)return reply({error:'VALIDATION'},400);const input=parsed.data;
 const client=await serverAuth();if(!client)return reply({error:'TEMPORARY_FAILURE'},503);let result;
 switch(input.action){
 case 'service':result=await client.rpc('save_operational_service',{business:input.businessId,service:input.id!,definition:input.definition});break;
 case 'staff':result=await client.rpc('save_operational_staff',{business:input.businessId,staff_member:input.id!,definition:input.definition});break;
 case 'hours':result=await client.rpc('replace_weekly_hours',{business:input.businessId,location:input.locationId,staff_member:input.staffId!,intervals:input.intervals});break;
 case 'exception':result=await client.rpc('save_operational_exception',{business:input.businessId,exception:input.id!,definition:input.definition});break;
 case 'removeException':result=await client.rpc('remove_operational_exception',{business:input.businessId,exception:input.id,kind:input.kind});break;
 case 'settings':result=await client.rpc('save_booking_settings',{business:input.businessId,settings:input.settings});break;
 }
 return result.error?failure(result.error):reply({ok:true,id:result.data});
 }catch(error){return reply({error:error instanceof SyntaxError?'VALIDATION':'TEMPORARY_FAILURE'},error instanceof SyntaxError?400:503);}
}
