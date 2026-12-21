import type {OnboardingOperation,OperationalWorkspace} from '@rantelio/contracts';
import {cyprusLocalToUtc,OnboardingValidationError} from '@rantelio/domain';
export function assertPersistedOperation(command:OnboardingOperation,receipt:{id:string}|{policyVersion:number}|{saved:number},w:OperationalWorkspace,locale:'en'|'el'){
 const fail=()=>{throw new OnboardingValidationError(command.action,locale==='el'?'Η αποθήκευση δεν επιβεβαιώθηκε από τον διακομιστή. Ανακτήστε την εκκρεμή αποθήκευση.':'The server did not confirm the saved values. Recover the pending save.');};
 const same=(a:string[],b:string[])=>JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
 if(command.action==='service'){
  const d=command.definition,s=w.services.find(s=>s.id===(('id' in receipt?receipt.id:command.id)));
  if(!s||s.name!==d.name||s.description!==d.description||s.price_cents!==d.priceCents||s.duration_minutes!==d.durationMinutes||s.buffer_before_minutes!==d.bufferBeforeMinutes||s.buffer_after_minutes!==d.bufferAfterMinutes||s.active!==d.active||s.category_id!==d.categoryId||!same(w.serviceLocations.filter(a=>a.service_id===s.id).map(a=>a.location_id),d.locationIds)||!same(w.staffServices.filter(a=>a.service_id===s.id).map(a=>a.staff_id),d.staffIds))fail();
 }else if(command.action==='staff'){
  const d=command.definition,s=w.staff.find(s=>s.id===(('id' in receipt?receipt.id:command.id)));
  if(!s||s.public_name!==d.publicName||s.active!==d.active||(s.user_id??null)!==d.userId||!same(w.staffLocations.filter(a=>a.staff_id===s.id).map(a=>a.location_id),d.locationIds)||!same(w.staffServices.filter(a=>a.staff_id===s.id).map(a=>a.service_id),d.serviceIds))fail();
 }else if(command.action==='settings'){
  const d=command.definition,s=w.settings;
  if(!s||s.lead_minutes!==d.leadMinutes||s.horizon_days!==d.horizonDays||s.cancellation_cutoff_minutes!==d.cancellationCutoffMinutes||s.slot_step_minutes!==d.slotStepMinutes)fail();
 }else if(command.action==='exception'){
  const d=command.definition,s=[...w.closures,...w.timeOff].find(s=>s.id===(('id' in receipt?receipt.id:command.id)));
  if(!s||s.reason!==d.reason||Date.parse(s.starts_at)!==Date.parse(cyprusLocalToUtc(d.startsLocal,d.startOffset??undefined))||Date.parse(s.ends_at)!==Date.parse(cyprusLocalToUtc(d.endsLocal,d.endOffset??undefined))||('location_id' in s?d.kind!=='location'||s.location_id!==d.targetId:d.kind!=='staff'||s.staff_id!==d.targetId))fail();
 }
}
