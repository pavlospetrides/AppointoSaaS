import {z} from 'zod';
import {availabilityQuerySchema,businessSlugSchema,customerAppointmentQuerySchema,pendingBookingIntentSchema,bookingRecoveryQuerySchema} from '@rantelio/contracts';
import {BookingError,getBookingInventory,getCustomerAppointments,getPublicBusiness,searchAvailableAppointments,searchRescheduleAvailability,submitPendingIntent,reconcileBookingRecovery} from '@rantelio/api-client';
import {authOrigin,serverAuth} from '../../../src/auth/server';
import {readBoundedJson} from '../../../src/http/read-json';
export const dynamic='force-dynamic';
const input=z.discriminatedUnion('operation',[
 z.object({operation:z.literal('profile'),slug:businessSlugSchema}).strict(),
 z.object({operation:z.literal('inventory'),businessId:z.uuid()}).strict(),
 z.object({operation:z.literal('search'),query:availabilityQuerySchema}).strict(),
 z.object({operation:z.literal('appointments'),query:customerAppointmentQuerySchema}).strict(),
 z.object({operation:z.literal('rescheduleSearch'),id:z.uuid(),version:z.number().int().positive(),query:availabilityQuerySchema.safeExtend({expectedActorId:z.uuid().optional()})}).strict(),
 z.object({operation:z.literal('submit'),intent:pendingBookingIntentSchema}).strict(),
 z.object({operation:z.literal('recovery'),query:bookingRecoveryQuerySchema}).strict(),
]);
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie, Origin'}});
export async function POST(request:Request){
 if(request.headers.get('origin')!==authOrigin()||request.headers.get('content-type')?.split(';')[0]!=='application/json')return reply({error:'FORBIDDEN'},403);
 if(Number(request.headers.get('content-length')??0)>16384)return reply({error:'VALIDATION'},413);
 try{
  const parsed=input.safeParse(await readBoundedJson(request,16384));if(!parsed.success)return reply({error:'VALIDATION'},400);
  const q=parsed.data;const client=await serverAuth();if(!client)return reply({error:'TEMPORARY_FAILURE'},503);
  let data:unknown;
  switch(q.operation){
   case 'profile':data=await getPublicBusiness(client,q.slug,request.signal);break;
   case 'inventory':data=await getBookingInventory(client,q.businessId,request.signal);break;
   case 'search':data=await searchAvailableAppointments(client,q.query,request.signal);break;
   case 'appointments':data=await getCustomerAppointments(client,q.query,request.signal);break;
   case 'rescheduleSearch':data=await searchRescheduleAvailability(client,q.id,q.version,q.query,request.signal);break;
   case 'submit':data=await submitPendingIntent(client,q.intent);break;
   case 'recovery':data=await reconcileBookingRecovery(client,q.query);break;
  }
  return reply({data});
 }catch(error){if(error instanceof Error&&error.message==='TOO_LARGE')return reply({error:'VALIDATION'},413);const code=error instanceof BookingError?error.code:'TEMPORARY_FAILURE';return reply({error:code},code==='RATE_LIMITED'?429:code==='UNAUTHENTICATED'?401:code==='FORBIDDEN'?403:409);}
}
