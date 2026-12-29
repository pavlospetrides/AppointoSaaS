import {calendarSegments,calendarWindow} from './calendar';

export type TimelineAppointment={id:string;startsAt:string;endsAt:string;staffId:string};
export type CalendarDraft={date:string;staffId?:string;startsAt?:string};
/** Use the complete tenant roster, never the filtered appointment list. */
export function employeeColors(ids:string[]){
 const colors=new Map<string,string>(),used=new Set<number>();
 for(const id of [...new Set(ids)].sort()){
  let hash=2166136261;for(const char of id)hash=Math.imul(hash^char.charCodeAt(0),16777619)>>>0;
  let hue=hash%360;while(used.has(hue))hue=(hue+137.508)%360;
  used.add(hue);colors.set(id,`hsl(${hue.toFixed(3)}, 62%, 46%)`);
 }
 return colors;
}
/** Elapsed minutes preserve DST gaps/folds. Minimum visual height also occupies a lane. */
export function businessTimeline<T extends TimelineAppointment>(date:string,appointments:T[]){
 const window=calendarWindow(date,1),base=Date.parse(window.from),dayMinutes=(Date.parse(window.until)-base)/60000;
 const rows=appointments.flatMap(appointment=>{const segment=calendarSegments(date,appointment.startsAt,appointment.endsAt);return segment?[{appointment,...segment}]:[];}).sort((a,b)=>a.start-b.start||a.end-b.end||a.appointment.id.localeCompare(b.appointment.id));
 const start=Math.min(480,...rows.map(r=>Math.floor(r.start/60)*60)),end=Math.min(dayMinutes,Math.max(1200,...rows.map(r=>Math.ceil(Math.max(r.end,r.start+30)/60)*60)));
 const placed:{appointment:T;start:number;end:number;lane:number;columns:number}[]=[];
 let group:typeof placed=[],groupEnd=-1,lanes:number[]=[];
 const flush=()=>{for(const row of group)row.columns=lanes.length;group=[];lanes=[];};
 for(const row of rows){
  if(row.start>=groupEnd){flush();groupEnd=-1;}
  let lane=lanes.findIndex(until=>until<=row.start);if(lane<0)lane=lanes.length;
  const visualEnd=Math.min(dayMinutes,Math.max(row.end,row.start+30));lanes[lane]=visualEnd;groupEnd=Math.max(groupEnd,visualEnd);
  const item={...row,end:visualEnd,lane,columns:1};placed.push(item);group.push(item);
 }
 flush();
 const instant=(minute:number)=>new Date(base+minute*60000).toISOString();
 return {start,end,placed,instant,hours:Array.from({length:Math.ceil((end-start)/60)},(_,i)=>start+i*60)};
}
export const timelineClock=(instant:string,locale:string,offset=false)=>new Intl.DateTimeFormat(locale==='el'?'el-CY':'en-GB',{timeZone:'Europe/Nicosia',hourCycle:'h23',hour:'2-digit',minute:'2-digit',...(offset?{timeZoneName:'shortOffset' as const}:{})}).format(new Date(instant));
