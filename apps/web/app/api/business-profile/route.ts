import { businessDraftSchema,ownerBusinessSchema,onboardingReadinessSchema } from '@rantelio/contracts';
import { listPublicCategories } from '@rantelio/api-client';
import { authOrigin,serverAuth } from '../../../src/auth/server';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
function failure(error:{code?:string}){return reply({error:error.code==='23505'?'SLUG_TAKEN':error.code==='22023'?'VALIDATION':'FORBIDDEN'},error.code==='23505'?409:error.code==='22023'?400:403);}
export async function GET(request:Request){
  const business=new URL(request.url).searchParams.get('businessId')??'';
  if(!uuid.test(business))return reply({error:'VALIDATION'},400);
  try{
    const client=await serverAuth();if(!client)return reply({error:'TEMPORARY_FAILURE'},503);
    const [{data,error},categories,readiness]=await Promise.all([client.rpc('get_owner_business',{business}),listPublicCategories(client),client.rpc('get_onboarding_readiness',{business})]);
    if(error)return failure(error);if(readiness.error)return failure(readiness.error);
    const parsed=ownerBusinessSchema.safeParse(data);
    return parsed.success?reply({business:parsed.data,categories,readiness:onboardingReadinessSchema.parse(readiness.data)}):reply({error:'NOT_FOUND'},404);
  }catch{return reply({error:'TEMPORARY_FAILURE'},503);}
}
export async function POST(request:Request){
  if(request.headers.get('origin')!==authOrigin()||request.headers.get('content-type')?.split(';')[0]!=='application/json')return reply({error:'FORBIDDEN'},403);
  try{
    const reader=request.body?.getReader();if(!reader)return reply({error:'VALIDATION'},400);
    let size=0;let raw='';const decoder=new TextDecoder();
    for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>20000){await reader.cancel();return reply({error:'VALIDATION'},413);}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();
    const body=JSON.parse(raw) as Record<string,unknown>;
    if(!body||typeof body!=='object'||Array.isArray(body))return reply({error:'VALIDATION'},400);
    if(typeof body.businessId!=='string'||!uuid.test(body.businessId))return reply({error:'VALIDATION'},400);
    const client=await serverAuth();if(!client)return reply({error:'TEMPORARY_FAILURE'},503);
    let result;
    if(body.action==='save'){
      const parsed=businessDraftSchema.safeParse(body.profile);if(!parsed.success)return reply({error:'VALIDATION'},400);
      result=await client.rpc('save_business_profile',{business:body.businessId,profile:parsed.data});
    }else if(body.action==='request')result=await client.rpc('request_business_publication',{business:body.businessId});
    else if(body.action==='unpublish')result=await client.rpc('unpublish_business',{business:body.businessId});
    else return reply({error:'VALIDATION'},400);
    return result.error?failure(result.error):reply({ok:true});
  }catch(error){return error instanceof SyntaxError?reply({error:'VALIDATION'},400):reply({error:'TEMPORARY_FAILURE'},503);}
}
