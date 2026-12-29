'use client';
import {useEffect,useState} from 'react';
import type {BusinessAppointment} from '@rantelio/contracts';
import {businessAppointmentDetailSchema} from '@rantelio/contracts';
import {BookingConfirmationReceipt} from '../booking/confirmation';
import {calendarRequest} from './transport';
export function BusinessBookingConfirmation({businessId,actor,businessName,id,reference,locale,onReturn}:{businessId:string;actor:string;businessName:string;id:string;reference:string;locale:'en'|'el';onReturn:()=>void}){
 const key=`${actor}:${businessId}:${id}`;
 const [record,setRecord]=useState<{key:string;appointment:BusinessAppointment}|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  let active=true;const controller=new AbortController();
  const timer=setTimeout(()=>{controller.abort();if(active)setError(true);},15000);
  void calendarRequest({operation:'detail',businessId,expectedActorId:actor,id},controller.signal).then(result=>{
   const data=businessAppointmentDetailSchema.parse(result);if(active&&!controller.signal.aborted&&data.appointment.id===id){setRecord({key,appointment:data.appointment});setError(false);}
  }).catch(()=>{if(active)setError(true);}).finally(()=>clearTimeout(timer));
  return()=>{active=false;clearTimeout(timer);controller.abort();};
 },[actor,businessId,id,key,attempt]);
 const a=record?.key===key?record.appointment:null;
 return <section className="workspace-panel" aria-label="Business booking confirmation">{a?<BookingConfirmationReceipt appointment={{...a,businessName}} actor={actor} businessId={businessId} locale={locale} onReturn={onReturn}/>:<><h2>{locale==='el'?'Η κράτηση καταχωρήθηκε':'Booking recorded'}</h2><p>{reference}</p><p role={error?'alert':'status'}>{error?(locale==='el'?'Δεν φορτώθηκε η επιβεβαίωση. Δοκιμάστε ξανά.':'Could not load confirmation. Retry.'):(locale==='el'?'Φόρτωση επιβεβαίωσης…':'Loading confirmation…')}</p><button className="button secondary" onClick={()=>setAttempt(value=>value+1)}>{locale==='el'?'Επανάληψη':'Retry'}</button><button className="button" onClick={onReturn}>{locale==='el'?'Επιστροφή στο ημερολόγιο':'Return to business calendar'}</button></>}</section>;
}
