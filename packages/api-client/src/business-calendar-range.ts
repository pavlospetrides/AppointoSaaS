import type {SupabaseClient} from '@supabase/supabase-js';
import type {Database,BusinessAppointment,BusinessCalendarQuery} from '@rantelio/contracts';
import {getBusinessCalendar} from './business-calendar';
/** Month UI composes the existing bounded week RPC; no wider database contract. */
export async function getBusinessCalendarRange(client:SupabaseClient<Database>,query:BusinessCalendarQuery,signal?:AbortSignal){
 const first=new Date(`${query.dateFrom}T12:00Z`),last=new Date(`${query.dateTo}T12:00Z`);
 if(!Number.isFinite(first.getTime())||!Number.isFinite(last.getTime())||first.toISOString().slice(0,10)!==query.dateFrom||last.toISOString().slice(0,10)!==query.dateTo||first>last||(last.getTime()-first.getTime())/86400000>41)throw Error('VALIDATION');
 const appointments=new Map<string,BusinessAppointment>();
 for(let date=new Date(first);date<=last;date.setUTCDate(date.getUTCDate()+7)){
  const end=new Date(Math.min(date.getTime()+6*86400000,last.getTime()));let offset=0;
  for(;;){
   if(signal?.aborted)throw Error('ABORTED');
   const page=await getBusinessCalendar(client,{...query,dateFrom:date.toISOString().slice(0,10),dateTo:end.toISOString().slice(0,10),offset,limit:100},signal);
   for(const a of page.appointments)appointments.set(a.id,a);
   if(page.nextOffset===null)break;if(page.nextOffset<=offset)throw Error('INVALID_PAGINATION');offset=page.nextOffset;
  }
 }
 return [...appointments.values()].sort((a,b)=>a.startsAt.localeCompare(b.startsAt)||a.id.localeCompare(b.id));
}
