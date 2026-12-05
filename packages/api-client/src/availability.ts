import type { SupabaseClient } from '@supabase/supabase-js';
import { availabilityQuerySchema,availabilityPageSchema } from '@rantelio/contracts';
import type { AvailabilityQuery,AvailabilityPage,Database } from '@rantelio/contracts';
import {BookingError} from './booking';
/** Normal search and future read-only AI callers share this exact SQL contract. */
export async function searchAvailableAppointments(client:SupabaseClient<Database>,query:AvailabilityQuery,signal?:AbortSignal):Promise<AvailabilityPage>{
 const filters=availabilityQuerySchema.parse(query);
 try{
  let request=client.rpc('search_available_appointments',{filters});
  if(signal)request=request.abortSignal(signal);
  const result=await request;
  if(result.error){if(result.error.message==='RATE_LIMITED')throw new BookingError('RATE_LIMITED');throw new Error('AVAILABILITY_UNAVAILABLE');}
  return availabilityPageSchema.parse(result.data);
 }catch(error){if(error instanceof BookingError&&error.code==='RATE_LIMITED')throw error;throw new Error('AVAILABILITY_UNAVAILABLE');}
}
