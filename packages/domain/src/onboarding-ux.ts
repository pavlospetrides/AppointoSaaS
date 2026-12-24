import {operationalServiceSchema,operationalStaffSchema,weeklyIntervalSchema} from '@rantelio/contracts';
import type {OperationalWorkspace,OwnerBusiness,WeeklyInterval} from '@rantelio/contracts';
import {eurosToCents} from './operations';

export type WorkingDay={working:boolean;start:string;end:string;breaks:{start:string;end:string}[]};
export type WorkingWeek=WorkingDay[]; // canonical weekday indices, Sunday=0
const minutes=(value:string)=>{if(!/^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/.test(value))throw Error('TIME_REQUIRED');const [h,m]=value.split(':').map(Number);return h!*60+m!;};
const clock=(value:number)=>value===1440?'24:00':`${String(Math.floor(value%1440/60)).padStart(2,'0')}:${String(value%60).padStart(2,'0')}`;
export function dayToIntervals(weekday:number,day:WorkingDay):WeeklyInterval[]{
 if(!day.working)return [];
 const start=minutes(day.start);let end=minutes(day.end);if(start>=1440||start===end)throw Error('FINISH_AFTER_START');if(end<start)end+=1440;
 const breaks=day.breaks.map(b=>{let a=minutes(b.start),z=minutes(b.end);if(a<start)a+=1440;if(z<=start)z+=1440;return {a,z};}).sort((a,b)=>a.a-b.a);
 const result:WeeklyInterval[]=[];let cursor=start;
 const emit=(a:number,z:number)=>{const shift=Math.floor(a/1440);result.push({weekday:(weekday+shift)%7,start:clock(a-shift*1440),end:clock(z-shift*1440)});};
 for(const b of breaks){if(b.a<cursor)throw Error('BREAK_OVERLAP');if(b.a<=start||b.z>=end||b.z<=b.a)throw Error('BREAK_OUTSIDE_WORK');if(b.a>cursor)emit(cursor,b.a);cursor=b.z;}
 if(cursor<end)emit(cursor,end);
 return weeklyIntervalSchema.array().parse(result);
}
export function intervalsToDay(rows:WeeklyInterval[],weekday:number):WorkingDay{
 const sorted=rows.filter(r=>r.weekday===weekday).map(r=>{const a=minutes(r.start),z=minutes(r.end);return {a,z:z<a?z+1440:z};}).sort((a,b)=>a.a-b.a);
 if(!sorted.length)return {working:false,start:'09:00',end:'18:00',breaks:[]};
 const breaks:{start:string;end:string}[]=[];let cursor=sorted[0]!.z;
 for(const row of sorted.slice(1)){if(row.a<cursor)throw Error('SCHEDULE_OVERLAP');if(row.a>cursor)breaks.push({start:clock(cursor),end:clock(row.a)});cursor=row.z;}
 return {working:true,start:clock(sorted[0]!.a),end:clock(cursor),breaks};
}
export const intervalsToWeek=(rows:WeeklyInterval[]):WorkingWeek=>Array.from({length:7},(_,day)=>intervalsToDay(rows,day));
export const weekToIntervals=(week:WorkingWeek)=>{
 if(week.length!==7)throw Error('WEEK_REQUIRED');const rows=week.flatMap((day,index)=>dayToIntervals(index,day));
 const windows=rows.map(row=>{const a=row.weekday*1440+minutes(row.start),z=row.weekday*1440+minutes(row.end);return {a,z:z<a?z+1440:z};});
 for(let i=0;i<windows.length;i++)for(let j=i+1;j<windows.length;j++)for(const shift of [-10080,0,10080])if(windows[i]!.a<windows[j]!.z+shift&&windows[j]!.a+shift<windows[i]!.z)throw Error('SCHEDULE_OVERLAP');
 return rows;
};
export const copyWeek=(week:WorkingWeek):WorkingWeek=>week.map(day=>({...day,breaks:day.breaks.map(b=>({...b}))}));
export type ServiceInput={name:string;description:string;price:string;duration:string;before:string;after:string};
export function serviceDefinition(business:OwnerBusiness,data:OperationalWorkspace,form:ServiceInput,id:string|null){
 const existing=data.services.find(s=>s.id===id);
 const place=business.location?.id;if(!place&&!existing)throw Error('LOCATION_REQUIRED');
 return operationalServiceSchema.parse({name:form.name,description:form.description,priceCents:eurosToCents(form.price),durationMinutes:Number(form.duration),bufferBeforeMinutes:Number(form.before),bufferAfterMinutes:Number(form.after),active:existing?.active??true,categoryId:existing?.category_id??business.categoryId,locationIds:existing?data.serviceLocations.filter(l=>l.service_id===id).map(l=>l.location_id):[place],staffIds:existing?data.staffServices.filter(l=>l.service_id===id).map(l=>l.staff_id):[]});
}
export function staffDefinition(data:OperationalWorkspace,form:{name:string;owner:boolean},id:string|null,actor:string){
 const existing=data.staff.find(s=>s.id===id);
 if(!existing&&form.owner&&(data.role!=='owner'||data.staff.some(s=>s.user_id===actor)))throw Error('OWNER_EXISTS');
 return operationalStaffSchema.parse({publicName:form.name,active:existing?.active??true,userId:existing?existing.user_id??null:form.owner?actor:null,locationIds:existing?data.staffLocations.filter(l=>l.staff_id===id).map(l=>l.location_id):data.locations.filter(l=>l.active).map(l=>l.id),serviceIds:existing?data.staffServices.filter(l=>l.staff_id===id).map(l=>l.service_id):data.services.filter(s=>s.active).map(s=>s.id)});
}
export function reconstructTeamMode(data:OperationalWorkspace,actor:string):'solo'|'team'{const active=data.staff.filter(s=>s.active);return active.length===0||active.length===1&&active[0]?.user_id===actor?'solo':'team';}
export function onboardingError(failure:unknown,locale:'en'|'el'):string{
 const retry=locale==='el'?'Η αποθήκευση δεν ολοκληρώθηκε. Τα στοιχεία σας διατηρούνται· δοκιμάστε ξανά.':'The save did not complete. Your entries are preserved; please retry.';
 if(failure instanceof Error&&['ScheduleValidationError','OnboardingValidationError'].includes(failure.name))return failure.message;
 const code=failure instanceof Error?failure.message:'';
 const messages:Record<string,[string,string]>={SERVICES_REQUIRED:['Add a service before continuing.','Προσθέστε μια υπηρεσία πριν συνεχίσετε.'],STAFF_REQUIRED:['Add a professional before continuing.','Προσθέστε επαγγελματία πριν συνεχίσετε.'],LOCATION_REQUIRED:['Save your business address in Step 2 first.','Αποθηκεύστε τη διεύθυνση στο Βήμα 2 πρώτα.'],TEAM_EXISTS:['Your other professionals are preserved. Manage their profiles before switching to working alone.','Οι άλλοι επαγγελματίες διατηρούνται. Διαχειριστείτε τα προφίλ τους πριν επιλέξετε ατομική εργασία.'],BREAK_OVERLAP:['Breaks must not overlap.','Τα διαλείμματα δεν πρέπει να επικαλύπτονται.'],BREAK_OUTSIDE_WORK:['Every break must start and finish within working hours.','Κάθε διάλειμμα πρέπει να αρχίζει και να τελειώνει μέσα στο ωράριο.'],FINISH_AFTER_START:['Choose different start and finish times.','Επιλέξτε διαφορετική ώρα έναρξης και λήξης.'],TIME_REQUIRED:['Choose a valid time.','Επιλέξτε έγκυρη ώρα.'],VALIDATION:['Enter a valid euro price with up to two decimal places.','Συμπληρώστε έγκυρη τιμή σε ευρώ με έως δύο δεκαδικά.'],RESERVATION_CONFLICT:['This change conflicts with a confirmed appointment. Adjust the schedule or manage the appointment first.','Η αλλαγή συγκρούεται με επιβεβαιωμένο ραντεβού. Αλλάξτε το ωράριο ή διαχειριστείτε πρώτα το ραντεβού.']};
 Object.assign(messages,{HOLIDAY_DATE_REQUIRED:['Choose the holiday dates and times.','Επιλέξτε ημερομηνίες και ώρες για την άδεια.'],HOLIDAY_UNSAVED:['Save or cancel the open holiday form before continuing.','Αποθηκεύστε ή ακυρώστε την ανοιχτή φόρμα άδειας πριν συνεχίσετε.'],HOLIDAY_ORDER:['The holiday must finish after it starts.','Η άδεια πρέπει να τελειώνει μετά την έναρξή της.'],SCHEDULE_REQUIRED:['Choose at least one working day for the business and a professional.','Επιλέξτε τουλάχιστον μία εργάσιμη ημέρα για την επιχείρηση και έναν επαγγελματία.'],SCHEDULE_OVERLAP:['Working hours overlap across two days. Check overnight hours.','Τα ωράρια επικαλύπτονται σε δύο ημέρες. Ελέγξτε τα νυχτερινά ωράρια.'],INVALID_OR_AMBIGUOUS_LOCAL_TIME:['The clock changes at this time. Choose a valid time or select its first/second occurrence.','Η ώρα αλλάζει εκείνη τη στιγμή. Επιλέξτε έγκυρη ώρα ή την πρώτη/δεύτερη εμφάνισή της.']});
 if(failure instanceof Error&&failure.name==='OnboardingRpcError'){
  const rpc=failure as Error&{reason:string;details:string;hint:string};
  const remedy=rpc.reason==='OUTSIDE_OPENING_HOURS'?(locale==='el'?'Απαιτείται έγκριση ιδιοκτήτη για το διευρυμένο ωράριο.':'The owner must explicitly approve these extended hours.'):messages[rpc.reason]?.[locale==='el'?1:0];
  return [rpc.reason,rpc.details,rpc.hint||remedy||retry].filter(Boolean).join(' — ');
 }
 const issues=(failure as {issues?:{path:PropertyKey[];message:string}[]})?.issues;
 if(issues?.length){const labels:Record<string,[string,string]>={name:['Service name','Ονομασία υπηρεσίας'],publicName:['Professional name','Όνομα επαγγελματία'],durationMinutes:['Duration (1–720 minutes)','Διάρκεια (1–720 λεπτά)'],bufferBeforeMinutes:['Buffer before (0–240 minutes)','Χρόνος πριν (0–240 λεπτά)'],bufferAfterMinutes:['Buffer after (0–240 minutes)','Χρόνος μετά (0–240 λεπτά)'],priceCents:['Euro price','Τιμή σε ευρώ'],city:['City','Πόλη'],district:['District','Επαρχία'],address:['Street address','Διεύθυνση']};return issues.map(i=>`${labels[String(i.path.at(-1))]?.[locale==='el'?1:0]??String(i.path.at(-1)??'Field')}: ${locale==='el'?'ελέγξτε την τιμή':'check this value'}`).join(' · ');}
 return messages[code]?.[locale==='el'?1:0]??[code,retry].filter(Boolean).join(' \u2014 ');
}
