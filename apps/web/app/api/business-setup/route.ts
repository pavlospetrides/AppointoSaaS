import {z} from 'zod';
import {cardStyleSchema,scheduleBatchSchema} from '@rantelio/contracts';
import {getBusinessSetupPreferences,saveBusinessSetupPreferences,saveOnboardingSchedules} from '@rantelio/api-client';
import {authOrigin,serverAuth} from '../../../src/auth/server';
import {boundedBody} from '../../../src/business/media-server';
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(request:Request){try{const business=z.uuid().parse(new URL(request.url).searchParams.get('businessId')),client=await serverAuth();if(!client)return reply({error:'FORBIDDEN'},403);return reply(await getBusinessSetupPreferences(client,business));}catch{return reply({error:'SETUP_UNAVAILABLE'},503);}}
export async function POST(request:Request){
 if(request.headers.get('origin')!==authOrigin()||request.headers.get('content-type')?.split(';')[0]!=='application/json')return reply({error:'FORBIDDEN'},403);
 try{const input=z.discriminatedUnion('action',[z.object({action:z.literal('preferences'),businessId:z.uuid(),expectedActorId:z.uuid(),teamMode:z.enum(['solo','team']).optional(),cardStyle:cardStyleSchema.optional()}).strict(),z.object({action:z.literal('schedules'),businessId:z.uuid(),expectedActorId:z.uuid(),requestId:z.uuid(),targets:scheduleBatchSchema}).strict()]).parse(JSON.parse((await boundedBody(request,280000)).toString('utf8')));const client=await serverAuth();if(!client)return reply({error:'FORBIDDEN'},403);
 return reply(input.action==='preferences'?await saveBusinessSetupPreferences(client,input.businessId,input.expectedActorId,input):await saveOnboardingSchedules(client,input.businessId,input.expectedActorId,input.requestId,input.targets));
 }catch(error){const code=error instanceof Error?error.message:'SAVE_FAILED';return reply({error:code},error instanceof z.ZodError?400:code==='ONBOARDING_FORBIDDEN'?403:503);}
}
