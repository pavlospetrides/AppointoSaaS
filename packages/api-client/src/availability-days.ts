import type {SupabaseClient} from '@supabase/supabase-js';
import {availabilityDaysQuerySchema,availabilityDaysSchema} from '@rantelio/contracts';
import type {AvailabilityDaysQuery,AvailabilityDays,Database,Json} from '@rantelio/contracts';

export class AvailabilityDaysError extends Error{
 constructor(readonly code:'NOT_INSTALLED'|'RATE_LIMITED'|'UNAVAILABLE'){
  super(code==='NOT_INSTALLED'?'DAY_SUMMARY_NOT_INSTALLED':code==='RATE_LIMITED'?'RATE_LIMITED':'DAY_SUMMARY_UNAVAILABLE');this.name='AvailabilityDaysError';
 }
}
// Prospective RPC typing stays separate from generated hosted types until the
// founder approves and applies the prepared migration, then types can regenerate.
type DaySummaryDatabase=Omit<Database,'public'>&{public:Omit<Database['public'],'Functions'>&{Functions:Database['public']['Functions']&{get_availability_days:{Args:{filters:Json};Returns:Json}}}};

export async function getAvailabilityDays(client:SupabaseClient<Database>,query:AvailabilityDaysQuery,signal?:AbortSignal):Promise<AvailabilityDays|null>{
 const filters=availabilityDaysQuerySchema.parse(query);
 try{
  let request=(client as unknown as SupabaseClient<DaySummaryDatabase>).rpc('get_availability_days',{filters});
  if(signal)request=request.abortSignal(signal);
  const {data,error}=await request;
  if(error)throw new AvailabilityDaysError(error.code==='PGRST202'?'NOT_INSTALLED':error.message==='RATE_LIMITED'?'RATE_LIMITED':'UNAVAILABLE');
  if(data===null)return null;
  const summary=availabilityDaysSchema.parse(data);
  const count=(Date.parse(filters.dateTo)-Date.parse(filters.dateFrom))/86400000+1;
  if(summary.days.length!==count||summary.days.some((day,index)=>day.date!==new Date(Date.parse(filters.dateFrom)+index*86400000).toISOString().slice(0,10)))throw new AvailabilityDaysError('UNAVAILABLE');
  return summary;
 }catch(error){if(error instanceof AvailabilityDaysError)throw error;throw new AvailabilityDaysError('UNAVAILABLE');}
}
