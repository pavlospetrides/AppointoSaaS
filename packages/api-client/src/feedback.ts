export const notificationCopy={
 en:{photoSaved:'Photo saved',photoRemoved:'Photo removed',photoRecovered:'Previous photo recovered. Save your selected replacement.',hoursUpdated:'Opening hours updated',changesSaved:'Changes saved',serviceAdded:'Service added',professionalAdded:'Professional added',bookingSaved:'Booking confirmed',bookingUpdated:'Appointment updated',requestSubmitted:'Request submitted',favoriteSaved:'Saved businesses updated',preferencesSaved:'Preferences saved',saveFailed:'Could not save. Your changes are kept. Retry.',retry:'Retry',dismiss:'Dismiss notification'},
 el:{photoSaved:'Η φωτογραφία αποθηκεύτηκε',photoRemoved:'Η φωτογραφία αφαιρέθηκε',photoRecovered:'Η προηγούμενη φωτογραφία ανακτήθηκε. Αποθηκεύστε τη νέα επιλογή.',hoursUpdated:'Το ωράριο ενημερώθηκε',changesSaved:'Οι αλλαγές αποθηκεύτηκαν',serviceAdded:'Η υπηρεσία προστέθηκε',professionalAdded:'Ο επαγγελματίας προστέθηκε',bookingSaved:'Η κράτηση επιβεβαιώθηκε',bookingUpdated:'Το ραντεβού ενημερώθηκε',requestSubmitted:'Το αίτημα υποβλήθηκε',favoriteSaved:'Οι αποθηκευμένες επιχειρήσεις ενημερώθηκαν',preferencesSaved:'Οι προτιμήσεις αποθηκεύτηκαν',saveFailed:'Η αποθήκευση απέτυχε. Οι αλλαγές διατηρήθηκαν. Δοκιμάστε ξανά.',retry:'Δοκιμάστε ξανά',dismiss:'Κλείσιμο ειδοποίησης'},
} as const;
export type NotificationCode=Exclude<keyof typeof notificationCopy.en,'retry'|'dismiss'>;
export type NotificationEvent={code:NotificationCode;kind:'success'|'error';actor?:string;key?:string;onRetry?:()=>void};
export type NotificationItem=NotificationEvent&{id:number};
const listeners=new Set<(event:NotificationEvent)=>void>();
/** Events have no replay buffer or server state. Only mounted client providers consume them. */
export function subscribeNotifications(listener:(event:NotificationEvent)=>void){listeners.add(listener);return()=>{listeners.delete(listener);};}
function send(event:NotificationEvent){for(const listener of listeners)try{listener(event);}catch{/* Feedback cannot turn a verified save into a failed operation. */}}
export function notifySuccess(code:NotificationCode,options:Omit<NotificationEvent,'code'|'kind'>={}){send({code,kind:'success',...options});}
export function notifyFailure(options:Omit<NotificationEvent,'code'|'kind'>={}){send({code:'saveFailed',kind:'error',...options});}
export function operationSuccess(action:string,id:unknown):NotificationCode{return ['hours','schedules','exception','removeException'].includes(action)?'hoursUpdated':action==='service'&&!id?'serviceAdded':action==='staff'&&!id?'professionalAdded':'changesSaved';}
export function createNotificationStore(){
 let item:NotificationItem|null=null,sequence=0,timer:ReturnType<typeof setTimeout>|undefined;
 const subscribers=new Set<()=>void>(),seen=new Set<string>();
 const emit=()=>{for(const listener of subscribers)listener();};
 const dismiss=(id?:number)=>{if(id!==undefined&&item?.id!==id)return;if(timer)clearTimeout(timer);timer=undefined;item=null;emit();};
 return {
  subscribe:(listener:()=>void)=>{subscribers.add(listener);return()=>{subscribers.delete(listener);};},
  getSnapshot:()=>item,
  push:(event:NotificationEvent)=>{const key=event.key?`${event.kind}:${event.code}:${event.key}`:null;if(key&&seen.has(key))return;if(key){seen.add(key);if(seen.size>256)seen.delete(seen.values().next().value!);}if(timer)clearTimeout(timer);item={...event,id:++sequence};const id=item.id;if(event.kind==='success')timer=setTimeout(()=>dismiss(id),3000);emit();},
  dismiss,
  dismissError:()=>{if(item?.kind==='error')dismiss();},
  reset:()=>{seen.clear();dismiss();},
  dispose:()=>{if(timer)clearTimeout(timer);subscribers.clear();seen.clear();},
 };
}
