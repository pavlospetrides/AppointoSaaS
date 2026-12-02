import type {SupabaseClient} from '@supabase/supabase-js';
import {bookingConfirmationSchema,bookingErrorCodeSchema,createBookingSchema,manualBookingSchema,cancelBookingSchema,rescheduleBookingSchema,updateBookingStatusSchema} from '@rantelio/contracts';
import type {Database,BookingConfirmation,BookingErrorCode,CreateBookingInput,ManualBookingInput,CancelBookingInput,RescheduleBookingInput,UpdateBookingStatusInput,Json} from '@rantelio/contracts';
export class BookingError extends Error {
 readonly code:BookingErrorCode;
 constructor(code:BookingErrorCode){super(code);this.name='BookingError';this.code=code;}
}
type Operation='create_booking'|'create_manual_booking'|'cancel_booking'|'reschedule_booking'|'update_booking_status';
async function mutate(client:SupabaseClient<Database>,operation:Operation,parsed:{success:boolean;data?:unknown},signal?:AbortSignal):Promise<BookingConfirmation>{
 if(!parsed.success)throw new BookingError('VALIDATION');
 try{
  let request=client.rpc(operation,{payload:parsed.data as Json});
  if(signal)request=request.abortSignal(signal);
  const result=await request;
  if(result.error){
   const code=bookingErrorCodeSchema.safeParse(result.error.message);
   throw new BookingError(code.success?code.data:'TEMPORARY_FAILURE');
  }
  const confirmation=bookingConfirmationSchema.safeParse(result.data);
  if(!confirmation.success)throw new BookingError('TEMPORARY_FAILURE');
  return confirmation.data;
 }catch(error){if(error instanceof BookingError)throw error;throw new BookingError('TEMPORARY_FAILURE');}
}
/** Preserve the same key and payload when a network response is uncertain. */
export const createBooking=(client:SupabaseClient<Database>,input:CreateBookingInput,signal?:AbortSignal)=>mutate(client,'create_booking',createBookingSchema.safeParse(input),signal);
export const createManualBooking=(client:SupabaseClient<Database>,input:ManualBookingInput,signal?:AbortSignal)=>mutate(client,'create_manual_booking',manualBookingSchema.safeParse(input),signal);
export const cancelBooking=(client:SupabaseClient<Database>,input:CancelBookingInput,signal?:AbortSignal)=>mutate(client,'cancel_booking',cancelBookingSchema.safeParse(input),signal);
export const rescheduleBooking=(client:SupabaseClient<Database>,input:RescheduleBookingInput,signal?:AbortSignal)=>mutate(client,'reschedule_booking',rescheduleBookingSchema.safeParse(input),signal);
export const updateBookingStatus=(client:SupabaseClient<Database>,input:UpdateBookingStatusInput,signal?:AbortSignal)=>mutate(client,'update_booking_status',updateBookingStatusSchema.safeParse(input),signal);
