import type {OperationalWorkspace,ScheduleTarget} from '@rantelio/contracts';
import {dayToIntervals,onboardingError,weekToIntervals} from '@rantelio/domain';
import type {WorkingWeek} from '@rantelio/domain';
import {onboardingCopy} from './business-onboarding-copy';

export class ScheduleValidationError extends Error {override name='ScheduleValidationError';}
export const scheduleRows=(data:OperationalWorkspace,location:string,staff:string|null)=>(staff?data.staffHours.filter(h=>h.staff_id===staff):data.locationHours).filter(h=>h.location_id===location).map(h=>({weekday:h.weekday,start:h.local_start.slice(0,5),end:h.local_end.slice(0,5)}));
export function validateWeek(week:WorkingWeek,name:string,locale:'en'|'el'){
 if(!week.some(day=>day.working))throw new ScheduleValidationError(`${name}: ${locale==='el'?'Δεν έχουν οριστεί εργάσιμες ημέρες.':'No working days have been configured.'}`);
 for(const [day,value]of week.entries())try{dayToIntervals(day,value);}catch(error){throw new ScheduleValidationError(`${name}: ${onboardingCopy[locale].days[day]} — ${onboardingError(error,locale)}`);}
 try{return weekToIntervals(week);}catch(error){throw new ScheduleValidationError(`${name}: ${onboardingError(error,locale)}`);}
}
export function requiredSchedules(data:OperationalWorkspace,locale:'en'|'el',complete=true){
 const targets:{locationId:string;staffId:string|null;name:string}[]=[];
 for(const location of data.locations.filter(l=>l.active)){
  targets.push({locationId:location.id,staffId:null,name:`${onboardingCopy[locale].opening}: ${location.address}`});
  for(const person of data.staff.filter(s=>s.active&&data.staffLocations.some(a=>a.staff_id===s.id&&a.location_id===location.id)))targets.push({locationId:location.id,staffId:person.id,name:person.public_name});
 }
 if(!targets.length)throw Error('LOCATION_REQUIRED');
 if(complete&&!targets.some(t=>t.staffId))throw Error('STAFF_REQUIRED');
 if(complete)for(const person of data.staff.filter(s=>s.active))if(!targets.some(t=>t.staffId===person.id))throw new ScheduleValidationError(`${person.public_name}: ${locale==='el'?'Επιλέξτε τοποθεσία στο Βήμα 4.':'Assign a business location in Step 4.'}`);
 return targets;
}
const signature=(intervals:ScheduleTarget['intervals'])=>JSON.stringify(intervals.flatMap(i=>i.end<i.start?[`${i.weekday}:${i.start}:24:00`,...(i.end==='00:00'?[]:[`${(i.weekday+1)%7}:00:00:${i.end}`])]:[`${i.weekday}:${i.start}:${i.end}`]).sort());
export function outsideIntervals(intervals:ScheduleTarget['intervals'],opening:ScheduleTarget['intervals']){
 const minutes=(time:string)=>Number(time.slice(0,2))*60+Number(time.slice(3));
 const windows=(rows:ScheduleTarget['intervals'])=>rows.flatMap(row=>{const a=row.weekday*1440+minutes(row.start),end=minutes(row.end);return [-10080,0,10080].map(shift=>({a:a+shift,z:row.weekday*1440+end+(end<minutes(row.start)?1440:0)+shift}));});
 const normal=windows(opening).sort((a,b)=>a.a-b.a);
 return intervals.filter(row=>{const a=row.weekday*1440+minutes(row.start),end=minutes(row.end),z=row.weekday*1440+end+(end<minutes(row.start)?1440:0);let cursor=a;for(const w of normal){if(w.a>cursor)break;if(w.z>cursor)cursor=w.z;if(cursor>=z)return false;}return true;});
}
export const scheduleSignature=signature;
export function assertPersistedSchedules(targets:ScheduleTarget[],data:OperationalWorkspace){
 for(const target of targets)if(signature(target.intervals)!==signature(scheduleRows(data,target.locationId,target.staffId)))throw Error('SCHEDULE_RECONCILIATION');
 for(const target of targets.filter(t=>t.extendedHours)){
  const approval=data.scheduleAuthorizations?.find(a=>a.locationId===target.locationId&&a.staffId===target.staffId);
  if(!approval||approval.mode!==target.extendedHours||signature(approval.intervals)!==signature(target.intervals))throw new ScheduleValidationError('Owner authorization was not persisted. Your schedule is preserved; retry the save.');
 }
}
