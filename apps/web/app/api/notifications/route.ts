import {notificationCommandSchema} from '@rantelio/contracts';
import {notificationRequest} from '@rantelio/api-client';
import {authOrigin,serverAuth} from '../../../src/auth/server';
export const dynamic='force-dynamic';
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie, Origin'}});
export async function POST(request:Request){
 if(request.headers.get('origin')!==authOrigin()||request.headers.get('content-type')?.split(';')[0]!=='application/json')return reply({error:'FORBIDDEN'},403);
 if(Number(request.headers.get('content-length')??0)>4096)return reply({error:'VALIDATION'},413);
 try{const raw=await request.text();if(raw.length>4096)return reply({error:'VALIDATION'},413);const q=notificationCommandSchema.safeParse(JSON.parse(raw));if(!q.success)return reply({error:'VALIDATION'},400);const client=await serverAuth();if(!client)return reply({error:'UNAVAILABLE'},503);return reply({data:await notificationRequest(client,q.data,request.signal)});}catch{return reply({error:'NOTIFICATION_UNAVAILABLE'},409);}
}
