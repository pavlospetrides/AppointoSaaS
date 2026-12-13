import {shiftLocalDate} from '@rantelio/api-client';
import type {AvailabilityOffer,AvailabilityPage,AvailabilityQuery} from '@rantelio/contracts';

export type DayState='available'|'fully_booked'|'closed'|'unavailable'|'unknown';
export type DayStates=Record<string,DayState>;
export function boundedCalendarDate(value:string,min:string,max:string){
 const valid=/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(`${value}T12:00:00Z`))&&new Date(`${value}T12:00:00Z`).toISOString().slice(0,10)===value;
 return !valid||value<min?min:value>max?max:value;
}
export function shiftMonth(month:string,offset:number){const d=new Date(`${month.slice(0,7)}-01T12:00:00Z`);d.setUTCMonth(d.getUTCMonth()+offset);return d.toISOString().slice(0,10);}
export function monthGrid(month:string):(string|null)[]{
 const first=`${month.slice(0,7)}-01`;const end=shiftLocalDate(shiftMonth(first,1),-1);const offset=(new Date(`${first}T12:00:00Z`).getUTCDay()+6)%7;
 const grid:(string|null)[]=Array.from({length:offset},()=>null);
 for(let date=first;date<=end;date=shiftLocalDate(date,1))grid.push(date);
 while(grid.length%7)grid.push(null);return grid;
}
export function uniqueTimes(offers:AvailabilityOffer[]){
 // Keep the first canonical server offer for each instant. SQL still assigns Any professional.
 return [...new Map([...offers].reverse().map(o=>[Date.parse(o.startsAt),o])).values()].sort((a,b)=>Date.parse(a.startsAt)-Date.parse(b.startsAt));
}
export function offerTimeLabels(offers:AvailabilityOffer[],locale:'en'|'el'){
 const tag=locale==='el'?'el-CY':'en-CY';const format=(instant:string,offset=false)=>new Intl.DateTimeFormat(tag,{timeZone:'Europe/Nicosia',hour:'2-digit',minute:'2-digit',hourCycle:'h23',...(offset?{timeZoneName:'shortOffset' as const}:{})}).format(new Date(instant));
 const counts=new Map<string,number>();for(const o of offers){const time=format(o.startsAt);counts.set(time,(counts.get(time)??0)+1);}
 return new Map(offers.map(o=>[o.startsAt,format(o.startsAt,(counts.get(format(o.startsAt))??0)>1)]));
}
type Scope=Pick<AvailabilityQuery,'businessId'|'locationId'|'serviceId'|'staffId'>;
/** Conservative fallback until the separately approved day-summary migration exists.
 * No closed/full-booked inference. A failed or truncated scan returns no classification.
 */
export async function loadOfferDays(search:(query:AvailabilityQuery,signal?:AbortSignal)=>Promise<AvailabilityPage>,scope:Scope,from:string,to:string,signal:AbortSignal):Promise<DayStates>{
 const days:DayStates={};
 for(let start=from;start<=to;start=shiftLocalDate(start,7)){
  const end=shiftLocalDate(start,6)<to?shiftLocalDate(start,6):to;
  const found=new Set<string>();const cursors=new Set<string>();let cursor:string|null=null;let pages=0;
  do{
   if(signal.aborted)throw new Error('ABORTED');
   if(++pages>40)throw new Error('INCOMPLETE_AVAILABILITY');
   const page=await search({...scope,dateFrom:start,dateTo:end,limit:50,cursor},signal);
   for(const offer of page.offers){const day=offer.localStart.slice(0,10);if(day>=start&&day<=end)found.add(day);}
   cursor=page.nextCursor;if(cursor){if(cursors.has(cursor))throw new Error('INCOMPLETE_AVAILABILITY');cursors.add(cursor);}
  }while(cursor);
  for(let day=start;day<=end;day=shiftLocalDate(day,1))days[day]=found.has(day)?'available':'unavailable';
 }
 return days;
}
