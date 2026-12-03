import {cyprusLocalToUtc} from './operations';
export function shiftCalendarDate(date:string,days:number):string{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('VALIDATION');
 const instant=new Date(`${date}T12:00:00Z`);
 if(!Number.isFinite(instant.getTime())||instant.toISOString().slice(0,10)!==date)throw Error('VALIDATION');
 instant.setUTCDate(instant.getUTCDate()+days);return instant.toISOString().slice(0,10);
}
export function calendarDates(date:string,view:'day'|'week'|'agenda'):string[]{
 const valid=shiftCalendarDate(date,0);const weekday=new Date(`${valid}T12:00Z`).getUTCDay();
 const first=view==='week'?shiftCalendarDate(valid,-((weekday+6)%7)):valid;
 return Array.from({length:view==='day'?1:7},(_,i)=>shiftCalendarDate(first,i));
}
export function calendarWindow(first:string,days:number){
 if(!Number.isInteger(days)||days<1||days>7)throw Error('VALIDATION');
 return {from:cyprusLocalToUtc(`${shiftCalendarDate(first,0)}T00:00`),until:cyprusLocalToUtc(`${shiftCalendarDate(first,days)}T00:00`)};
}
/** Elapsed-axis positions distinguish both autumn folds and omit spring gaps. */
export function calendarSegments(date:string,from:string,until:string):{start:number;end:number}|null{
 const window=calendarWindow(date,1),base=Date.parse(window.from),end=Date.parse(window.until);
 const left=Math.max(base,Date.parse(from)),right=Math.min(end,Date.parse(until));
 return left<right?{start:(left-base)/60000,end:(right-base)/60000}:null;
}
