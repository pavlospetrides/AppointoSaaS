import {z} from 'zod';
import type {SupabaseClient} from '@supabase/supabase-js';
import {businessCalendarRequestSchema,businessCalendarPageSchema,businessAppointmentDetailSchema,businessCustomerPageSchema,bookingInventorySchema,availabilityPageSchema,managementRecoverySchema,managementResultSchema} from '@rantelio/contracts';
import type {BusinessCalendarRequest,BusinessCalendarQuery,BusinessCalendarPage,BusinessAppointmentDetail,BusinessCustomerPage,Database,Json} from '@rantelio/contracts';
import {BookingError} from './booking';
import {reconcileBookingRecovery} from './customer-booking';
/** Every operation validates both sides of the protected RPC boundary. */
export async function businessCalendarRequest(client:SupabaseClient<Database>,input:BusinessCalendarRequest,signal?:AbortSignal):Promise<unknown>{
 const parsed=businessCalendarRequestSchema.safeParse(input);if(!parsed.success)throw new BookingError('VALIDATION');
 const q=parsed.data;
 async function rpc(name:keyof Database['public']['Functions'],args:Record<string,unknown>,schema:z.ZodType){
  try{
   let call=client.rpc(name,args as never);if(signal)call=call.abortSignal(signal);
   const r=await call;if(r.error){const {bookingErrorCodeSchema}=await import('@rantelio/contracts');const code=bookingErrorCodeSchema.safeParse(r.error.message==='RESERVATION_CONFLICT'?'SLOT_TAKEN':r.error.message==='INVALID_OR_AMBIGUOUS_LOCAL_TIME'?'VALIDATION':r.error.message);throw new BookingError(code.success?code.data:'TEMPORARY_FAILURE');}
   const result=schema.safeParse(r.data);if(!result.success)throw new BookingError('TEMPORARY_FAILURE');return result.data;
  }catch(e){if(e instanceof BookingError)throw e;throw new BookingError('TEMPORARY_FAILURE');}
 }
 switch(q.operation){
  case 'calendar':return rpc('get_business_calendar',{filters:q.query as Json},businessCalendarPageSchema);
  case 'detail':return rpc('get_business_appointment',{business:q.businessId,appointment:q.id,expected_actor:q.expectedActorId},businessAppointmentDetailSchema);
  case 'customers':return rpc('get_business_customers',{filters:q.query as Json},businessCustomerPageSchema);
  case 'inventory':return rpc('get_management_inventory',{business:q.businessId,expected_actor:q.expectedActorId},bookingInventorySchema);
  case 'search':{
   if(q.query.businessId&&q.query.businessId!==q.businessId)throw new BookingError('FORBIDDEN');
   return rpc('search_management_availability',{business:q.businessId,expected_actor:q.expectedActorId,filters:{...q.query,businessId:q.businessId} as Json,appointment:q.id,expected_version:q.version},availabilityPageSchema);
  }
  case 'prepare':return rpc('prepare_management_intent',{input:{businessId:q.input.businessId,expectedActorId:q.input.expectedActorId,expectedToken:q.input.expectedToken,...(q.input.intentId?{intentId:q.input.intentId}:{}),...q.input.intent} as Json},z.uuid());
  case 'run':return rpc('run_management_intent',{business:q.businessId,intent:q.id,expected_actor:q.expectedActorId},managementResultSchema);
  case 'inspect':return rpc('inspect_management_recovery',{business:q.businessId,expected_actor:q.expectedActorId,...(q.id?{expected_intent:q.id,expected_token:q.expectedToken??null}:{})},managementRecoverySchema);
  case 'acknowledge':return rpc('acknowledge_management_intent',{business:q.businessId,intent:q.id,expected_actor:q.expectedActorId},z.literal(true));
  case 'settle':{
   await rpc('inspect_management_recovery',{business:q.businessId,expected_actor:q.expectedActorId},managementRecoverySchema);
   const result=await reconcileBookingRecovery(client,{mode:'settle',expectedActorId:q.expectedActorId,identity:null,expectedToken:q.expectedToken});
   if(result.state==='changed')throw new BookingError('IDEMPOTENCY_CONFLICT');
   return rpc('inspect_management_recovery',{business:q.businessId,expected_actor:q.expectedActorId},managementRecoverySchema);
  }
 }
}
export async function getBusinessCalendar(client:SupabaseClient<Database>,query:BusinessCalendarQuery,signal?:AbortSignal):Promise<BusinessCalendarPage>{return businessCalendarPageSchema.parse(await businessCalendarRequest(client,{operation:'calendar',query},signal));}
export async function getBusinessAppointment(client:SupabaseClient<Database>,businessId:string,expectedActorId:string,id:string,signal?:AbortSignal):Promise<BusinessAppointmentDetail>{return businessAppointmentDetailSchema.parse(await businessCalendarRequest(client,{operation:'detail',businessId,expectedActorId,id},signal));}
export async function getBusinessCustomers(client:SupabaseClient<Database>,query:Extract<BusinessCalendarRequest,{operation:'customers'}>['query'],signal?:AbortSignal):Promise<BusinessCustomerPage>{return businessCustomerPageSchema.parse(await businessCalendarRequest(client,{operation:'customers',query},signal));}
export async function getManagementAvailability(client:SupabaseClient<Database>,input:Extract<BusinessCalendarRequest,{operation:'search'}>,signal?:AbortSignal){return availabilityPageSchema.parse(await businessCalendarRequest(client,input,signal));}
export async function getManagementRecovery(client:SupabaseClient<Database>,businessId:string,expectedActorId:string,signal?:AbortSignal){return managementRecoverySchema.parse(await businessCalendarRequest(client,{operation:'inspect',businessId,expectedActorId},signal));}
