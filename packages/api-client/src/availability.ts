import type { SupabaseClient } from '@supabase/supabase-js';
import { availabilityQuerySchema,availabilityPageSchema } from '@rantelio/contracts';
import type { AvailabilityQuery,AvailabilityPage,Database } from '@rantelio/contracts';
/** Normal search and future read-only AI callers share this exact SQL contract. */
export async function searchAvailableAppointments(client:SupabaseClient<Database>,query:AvailabilityQuery,signal?:AbortSignal):Promise<AvailabilityPage>{
 const filters=availabilityQuerySchema.parse(query);
 try{
  let request=client.rpc('search_available_appointments',{filters});
  if(signal)request=request.abortSignal(signal);
  const result=await request;
  if(result.error)throw new Error('AVAILABILITY_UNAVAILABLE');
  return availabilityPageSchema.parse(result.data);
 }catch{throw new Error('AVAILABILITY_UNAVAILABLE');}
}
