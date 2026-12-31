import type {OnboardingOperation,OperationalWorkspace,OperationalMutation} from '@rantelio/contracts';
import {cyprusLocalToUtc} from './operations';
import {OnboardingValidationError} from './onboarding-profile';
const signature=(rows:{weekday:number;start:string;end:string}[])=>JSON.stringify(rows.flatMap(r=>r.end<r.start?[`${r.weekday}:${r.start}:24:00`,...(r.end==='00:00'?[]:[`${(r.weekday+1)%7}:00:00:${r.end}`])]:[`${r.weekday}:${r.start}:${r.end}`]).sort());
type PersistedOperation={ [A in OnboardingOperation['action']]:Pick<Extract<OnboardingOperation,{action:A}>,'action'|'id'|'definition'> }[OnboardingOperation['action']];
export function assertPersistedOperation(command:PersistedOperation,receipt:{id:string}|{policyVersion:number}|{saved:number},w:OperationalWorkspace,locale:'en'|'el'){
 const fail=()=>{throw new OnboardingValidationError(command.action,locale==='el'?'Η αποθήκευση δεν επιβεβαιώθηκε από τον διακομιστή. Ανακτήστε την εκκρεμή αποθήκευση.':'The server did not confirm the saved values. Recover the pending save.');};
 const same=(a:string[],b:string[])=>JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
 if(command.action==='schedules'){
  for(const target of command.definition.targets){
   const rows=(target.staffId?w.staffHours.filter(h=>h.staff_id===target.staffId):w.locationHours).filter(h=>h.location_id===target.locationId).map(h=>({weekday:h.weekday,start:h.local_start.slice(0,5),end:h.local_end.slice(0,5)}));
   if(signature(rows)!==signature(target.intervals))fail();
   if(target.extendedHours){const approval=w.scheduleAuthorizations?.find(a=>a.locationId===target.locationId&&a.staffId===target.staffId);if(!approval||approval.mode!==target.extendedHours||signature(approval.intervals)!==signature(target.intervals))fail();}
  }
 }else if(command.action==='service'){
  const d=command.definition,s=w.services.find(s=>s.id===(('id' in receipt?receipt.id:command.id)));
  if(!s||s.name!==d.name||s.description!==d.description||s.price_cents!==d.priceCents||s.duration_minutes!==d.durationMinutes||s.buffer_before_minutes!==d.bufferBeforeMinutes||s.buffer_after_minutes!==d.bufferAfterMinutes||s.active!==d.active||s.category_id!==d.categoryId||!same(w.serviceLocations.filter(a=>a.service_id===s.id).map(a=>a.location_id),d.locationIds)||!same(w.staffServices.filter(a=>a.service_id===s.id).map(a=>a.staff_id),d.staffIds))fail();
 }else if(command.action==='staff'){
  const d=command.definition,s=w.staff.find(s=>s.id===(('id' in receipt?receipt.id:command.id)));
  if(!s||s.public_name!==d.publicName||s.active!==d.active||d.userId!==undefined&&(s.user_id??null)!==d.userId||!same(w.staffLocations.filter(a=>a.staff_id===s.id).map(a=>a.location_id),d.locationIds)||!same(w.staffServices.filter(a=>a.staff_id===s.id).map(a=>a.service_id),d.serviceIds))fail();
 }else if(command.action==='settings'){
  const d=command.definition,s=w.settings;
  if(!s||s.lead_minutes!==d.leadMinutes||s.horizon_days!==d.horizonDays||s.cancellation_cutoff_minutes!==d.cancellationCutoffMinutes||s.slot_step_minutes!==d.slotStepMinutes)fail();
 }else if(command.action==='exception'){
  const d=command.definition,s=[...w.closures,...w.timeOff].find(s=>s.id===(('id' in receipt?receipt.id:command.id)));
  if(!s||s.reason!==d.reason||Date.parse(s.starts_at)!==Date.parse(cyprusLocalToUtc(d.startsLocal,d.startOffset??undefined))||Date.parse(s.ends_at)!==Date.parse(cyprusLocalToUtc(d.endsLocal,d.endOffset??undefined))||('location_id' in s?d.kind!=='location'||s.location_id!==d.targetId:d.kind!=='staff'||s.staff_id!==d.targetId))fail();
 }
}

export function assertOperationalMutation(input:OperationalMutation,id:unknown,workspace:OperationalWorkspace,locale:'en'|'el'){
 if(input.action==='removeException'){if([...workspace.closures,...workspace.timeOff].some(row=>row.id===input.id))throw Error('RECONCILIATION');return;}
 if(input.action==='hours'){assertPersistedOperation({action:'schedules',id:null,definition:{targets:[{locationId:input.locationId,staffId:input.staffId,intervals:input.intervals}]}},{saved:1},workspace,locale);return;}
 if(input.action==='settings'){assertPersistedOperation({action:'settings',id:null,definition:input.settings},{policyVersion:Number(id)},workspace,locale);return;}
 if(typeof id!=='string')throw Error('RECONCILIATION');assertPersistedOperation(input,{id},workspace,locale);
}
