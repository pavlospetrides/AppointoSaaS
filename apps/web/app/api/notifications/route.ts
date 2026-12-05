import {notificationCommandSchema} from '@rantelio/contracts';
import {notificationRequest} from '@rantelio/api-client';
import {authOrigin,serverAuth} from '../../../src/auth/server';
import {readBoundedJson} from '../../../src/http/read-json';
export const dynamic='force-dynamic';
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie, Origin'}});
export async function POST(request:Request){
 if(request.headers.get('origin')!==authOrigin()||request.headers.get('content-type')?.split(';')[0]!=='application/json')return reply({error:'FORBIDDEN'},403);
 if(Number(request.headers.get('content-length')??0)>4096)return reply({error:'VALIDATION'},413);
 try{const q=notificationCommandSchema.safeParse(await readBoundedJson(request,4096));if(!q.success)return reply({error:'VALIDATION'},400);const client=await serverAuth();if(!client)return reply({error:'UNAVAILABLE'},503);return reply({data:await notificationRequest(client,q.data,request.signal)});}catch(error){if(error instanceof Error&&error.message==='TOO_LARGE')return reply({error:'VALIDATION'},413);return reply({error:'NOTIFICATION_UNAVAILABLE'},409);}
}
