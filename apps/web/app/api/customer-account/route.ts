import {accountCommandSchema} from '@rantelio/contracts';
import {customerAccount,publicReviews} from '@rantelio/api-client';
import {authOrigin,serverAuth} from '../../../src/auth/server';
export const dynamic='force-dynamic';
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie, Origin'}});
export async function POST(request:Request){
 if(request.headers.get('origin')!==authOrigin()||request.headers.get('content-type')?.split(';')[0]!=='application/json')return reply({error:'FORBIDDEN'},403);
 if(Number(request.headers.get('content-length')??0)>16384)return reply({error:'VALIDATION'},413);
 try{
  const raw=await request.text();if(raw.length>12000)return reply({error:'VALIDATION'},413);
  const parsed=accountCommandSchema.safeParse(JSON.parse(raw));if(!parsed.success)return reply({error:'VALIDATION'},400);
  const client=await serverAuth();if(!client)return reply({error:'UNAVAILABLE'},503);
  return reply({data:await customerAccount(client,parsed.data,request.signal)});
 }catch{return reply({error:'ACCOUNT_UNAVAILABLE'},409);}
}
export async function GET(request:Request){
 try{const u=new URL(request.url);const client=await serverAuth();if(!client)return reply({error:'UNAVAILABLE'},503);return reply({data:await publicReviews(client,u.searchParams.get('businessId')??'',Number(u.searchParams.get('offset')??0),request.signal)});}catch{return reply({error:'UNAVAILABLE'},400);}
}
