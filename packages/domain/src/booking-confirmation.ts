import type {CustomerAppointment} from '@rantelio/contracts';
export type ReceiptAppointment=Pick<CustomerAppointment,'id'|'businessId'|'status'|'source'|'version'|'businessName'|'address'|'city'|'reference'|'serviceName'|'staffName'|'staffId'|'priceCents'|'startsAt'|'endsAt'>;
/** All implemented business locations enforce Europe/Nicosia in the SQL schema. */
export function bookingConfirmationLines(a:ReceiptAppointment,locale:'en'|'el'){
 const el=locale==='el',timeZone='Europe/Nicosia';
 const date=new Intl.DateTimeFormat(el?'el-CY':'en-GB',{timeZone,dateStyle:'full'}).format(new Date(a.startsAt));
 const clock=new Intl.DateTimeFormat(el?'el-CY':'en-GB',{timeZone,hour:'2-digit',minute:'2-digit',hour12:false});
 return {
  title:el?'Επιβεβαίωση κράτησης':'Booking confirmation',business:a.businessName,location:[a.address,a.city].filter(Boolean).join(', '),
  rows:[[el?'Κωδικός κράτησης':'Booking reference',a.reference],[el?'Ημερομηνία':'Appointment date',date],[el?'Ώρα':'Time',`${clock.format(new Date(a.startsAt))} – ${clock.format(new Date(a.endsAt))} (${timeZone})`],[el?'Υπηρεσία':'Service',a.serviceName],[el?'Επαγγελματίας':'Professional',a.staffName.trim()||(a.staffId?(el?'Έχει ανατεθεί επαγγελματίας':'Professional assigned'):(el?'Δεν έχει ανατεθεί':'Not assigned'))],[el?'Συνολική τιμή':'Total price',new Intl.NumberFormat(el?'el-CY':'en-IE',{style:'currency',currency:'EUR'}).format(a.priceCents/100)]],
  pay:el?'Πληρώστε μετρητά στην επιχείρηση':'Pay cash at the business',collected:el?'Δεν εισπράχθηκε πληρωμή':'No payment collected',
  notice:el?'Επιβεβαίωση κράτησης — δεν αποτελεί οικονομική ή φορολογική απόδειξη.':'Booking confirmation — not a financial or tax receipt.',
  appointments:el?'Τα ραντεβού μου':'View My Appointments',home:el?'Επιστροφή στην αρχική':'Back to Home',tear:el?'Αποκοπή επιβεβαίωσης':'Tear off confirmation',
 };
}
/** Finite feedback sequence; callers cancel on blur, background and completion. */
export function schedulePrintFeedback(schedule:(task:()=>void,delay:number)=>unknown,cancel:(id:unknown)=>void,pulse:()=>void){
 let active=true;const timers=[180,520,860,1200,1540,1880].map(delay=>schedule(()=>{if(active)pulse();},delay));
 return ()=>{active=false;timers.forEach(cancel);};
}
