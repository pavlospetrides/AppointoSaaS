import {notifySuccess} from '@rantelio/api-client/feedback';
import {NativeBookingConfirmation} from './booking-confirmation';
import {CustomerReview} from './customer-account';
import {BookingRecoveryPanel} from './booking-recovery';
import {useCallback,useEffect,useState} from 'react';
import {ActivityIndicator,AppState,Platform} from 'react-native';
import {useFocusEffect,useLocalSearchParams} from 'expo-router';
import {z} from 'zod';
import type {CustomerAppointment,AvailabilityOffer} from '@rantelio/contracts';
import {BookingError,calendarEvent,cyprusDate,formatCyprusInstant,loadAllSlots,shiftLocalDate} from '@rantelio/api-client';
import {usePendingBooking} from '@rantelio/api-client/customer-react';
import {money} from '@rantelio/i18n';
import {usePreview} from '../lib/preview-context';
import {useAuth} from '../lib/auth-context';
import {bookingTransport,bookingStorage,bookingRequestKey} from '../lib/booking-client';
import {Action,Chip,Choice,Field,Label,Notice,Page,Panel,Row} from '../components/ui';
import {BookingFailure} from './live-booking';
import {ProfessionalAvatar} from '../components/professional-avatar';

export function NativeAppointmentSummary({appointment:a}:{appointment:CustomerAppointment}){
 const {t,locale}=usePreview();const status={confirmed:t.bookingConfirmed,cancelled:t.bookingCancelled,completed:t.bookingCompleted,no_show:t.bookingNoShow}[a.status];
 return <><Label kind="title">{a.serviceName}</Label><Label>{a.businessName}</Label><Label>{t.bookingProvider}: {a.staffName}</Label><Label>{a.address}, {a.city}</Label><Label>{formatCyprusInstant(a.startsAt,locale)}</Label><Label>{t.bookingDuration}: {a.durationMinutes} · {money(a.priceCents,locale)}</Label><Label>{status}</Label><Label>{t.bookingReference}: {a.reference}</Label><Notice>{t.bookingCutoff.replace('{hours}',String(a.policy.cancellationCutoffMinutes/60))}</Notice><Label>{t.bookingPayVenue}</Label></>;
}
export function LiveAppointments({id}:{id?:string}){
 const {confirmed}=useLocalSearchParams<{confirmed?:string}>();
 const {t,locale}=usePreview();const auth=useAuth();const user=auth.access?.profile.id??null;const refreshAuth=auth.refresh;
 const [view,setView]=useState<'upcoming'|'past'|'cancelled'>('upcoming');const [offset,setOffset]=useState(0);const [attempt,setAttempt]=useState(0);const readKey=id??`${view}:${offset}`;
 const [state,setState]=useState<{owner:string|null;key:string;items:CustomerAppointment[];next:number|null;error:string|null;loading:boolean}>({owner:null,key:"",items:[],next:null,error:null,loading:true});
 const pending=usePendingBooking(bookingTransport,bookingStorage,user);const [action,setAction]=useState<'cancel'|'reschedule'|null>(null);
 const [date,setDate]=useState(cyprusDate());const [staff,setStaff]=useState('');const [offers,setOffers]=useState<AvailabilityOffer[]>([]);const [selected,setSelected]=useState<AvailabilityOffer|null>(null);const [searching,setSearching]=useState(false);const [searchError,setSearchError]=useState<string|null>(null);
 const refresh=()=>{setAttempt(n=>n+1);setAction(null);setSelected(null);};
 useFocusEffect(useCallback(()=>{setAttempt(n=>n+1);},[]));
 useEffect(()=>{const listener=AppState.addEventListener('change',value=>{if(value==='active')setAttempt(n=>n+1);});return ()=>listener.remove();},[]);
 useEffect(()=>{const abort=new AbortController();let active=true;
  void (async()=>{if(!user)return;setState(s=>({...s,loading:true,error:null}));try{
   if(id&&!z.uuid().safeParse(id).success)throw new BookingError('FORBIDDEN');
   const page=await bookingTransport.appointments(id?{id,limit:1,expectedActorId:user}:{view,limit:20,offset,expectedActorId:user},abort.signal);
   if(active)setState({owner:user,key:readKey,items:page.appointments,next:page.nextOffset,error:null,loading:false});
  }catch(e){if(active){const code=e instanceof BookingError?e.code:'TEMPORARY_FAILURE';if(code==='UNAUTHENTICATED')void refreshAuth();setState(previous=>({owner:user,key:readKey,items:code==='TEMPORARY_FAILURE'&&previous.owner===user&&previous.key===readKey?previous.items:[],next:code==='TEMPORARY_FAILURE'&&previous.owner===user&&previous.key===readKey?previous.next:null,error:code,loading:false}));}}})();return ()=>{active=false;abort.abort();};
 },[user,id,view,offset,attempt,readKey,refreshAuth]);
 const items=state.owner===user&&state.key===readKey&&user?state.items:[];const appointment=items[0];const appointmentId=appointment?.id;const appointmentVersion=appointment?.version;
 useEffect(()=>{if(action!=='reschedule'||!appointmentId||!appointmentVersion||!user||!/^\d{4}-\d{2}-\d{2}$/.test(date))return;const abort=new AbortController();let active=true;
  void (async()=>{setSearching(true);setOffers([]);setSelected(null);setSearchError(null);try{
   const values=await loadAllSlots(cursor=>bookingTransport.rescheduleSearch(appointmentId,appointmentVersion,{dateFrom:date,dateTo:date,staffId:staff||null,limit:50,cursor,expectedActorId:user},abort.signal));if(active)setOffers(values);
  }catch(e){if(active){setOffers([]);setSearchError(e instanceof BookingError?e.code:'TEMPORARY_FAILURE');}}finally{if(active)setSearching(false);}})();return ()=>{active=false;abort.abort();};
 },[action,appointmentId,appointmentVersion,user,date,staff,attempt]);
 async function mutate(operation:'cancel'|'reschedule'){
  if(!appointment||pending.busy||(operation==='reschedule'&&(!selected||!offers.includes(selected)||searching)))return;
  const result=await pending.run(operation==='cancel'?{operation,payload:{id:appointment.id,expectedVersion:appointment.version,idempotencyKey:bookingRequestKey(),reason:null}}:selected?{operation,payload:{id:appointment.id,expectedVersion:appointment.version,idempotencyKey:bookingRequestKey(),startsAt:selected.startsAt,staffId:selected.staffId,expectedPriceCents:appointment.priceCents}}:undefined);
  if(result){notifySuccess('bookingUpdated',{actor:user??undefined,key:`${result.id}:${result.version}`});refresh();}else setAttempt(n=>n+1);
 }
 function download(a:CustomerAppointment){if(Platform.OS!=='web')return;const url=URL.createObjectURL(new Blob([calendarEvent(a)],{type:'text/calendar;charset=utf-8'}));const anchor=document.createElement('a');anchor.href=url;anchor.download=`rantelio-${a.id}.ics`;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return <Page title={id&&confirmed==='1'&&appointment?.status==='confirmed'?t.bookingCommitted:id?t.bookingDetails:t.bookingAppointments} synthetic={false}>
  {auth.loading?<><ActivityIndicator/><Label>{t.authRestoring}</Label></>:!user?<><Notice>{t.bookingLogin}</Notice><Action title={t.login} href={`/login?next=${encodeURIComponent(id?`/appointment/${id}`:'/appointments')}`}/></>:<>
   {!id&&<Row>{(['upcoming','past','cancelled'] as const).map(v=><Chip selected={view===v} key={v} title={v==='upcoming'?t.bookingUpcoming:v==='past'?t.bookingPast:t.bookingCancelled} onPress={()=>{setView(v);setOffset(0);}}/>)}</Row>}
   <BookingFailure code={state.error??pending.error}/>{(state.loading||state.key!==readKey)&&<><ActivityIndicator/><Label>{t.bookingLoading}</Label></>}
   {pending.blocked&&<BookingRecoveryPanel recovery={pending} onCommitted={()=>refresh()} onCleared={refresh}/>}
   {pending.confirmation&&<Notice>{pending.confirmation.status==='cancelled'?t.bookingCancelled:t.bookingConfirmed} · {pending.confirmation.reference}</Notice>}
   {!state.loading&&state.key===readKey&&!state.error&&!items.length&&<Notice>{t.bookingNoAppointments}</Notice>}
   {items.map(a=><Panel key={a.id}><ProfessionalAvatar businessId={a.businessId} businessSlug={a.businessSlug} staffId={a.staffId} name={a.staffName}/>{id&&a.status==='confirmed'&&user?<NativeBookingConfirmation appointment={a} actor={user} locale={locale}/>:<NativeAppointmentSummary appointment={a}/>}{a.status==='completed'&&<CustomerReview appointmentId={a.id}/>}{!id?<Action title={t.bookingDetails} href={`/appointment/${a.id}`} secondary/>:<>
    {Platform.OS==='web'?<Action title={t.bookingCalendar} onPress={()=>download(a)} secondary/>:<Notice>{t.bookingCalendarNative}</Notice>}
    <Action title={t.bookingRebook} href={`/booking/${a.businessSlug}/service?locationId=${a.locationId}&serviceId=${a.serviceId}&staffId=${a.staffId}`}/>
    {a.status==='confirmed'&&<><Action title={t.bookingCancel} disabled={pending.busy||pending.blocked} onPress={()=>setAction('cancel')} secondary/><Action title={t.bookingReschedule} disabled={pending.busy||pending.blocked} onPress={()=>{setAction('reschedule');setStaff(a.staffId);setDate(cyprusDate(a.startsAt));}} secondary/></>}
    {action==='cancel'&&<><Label kind="title">{t.bookingCancelReview}</Label><Notice>{t.bookingCancelQuestion}</Notice><Action title={t.bookingCancelReview} disabled={pending.busy||pending.blocked||!pending.ready} onPress={()=>void mutate('cancel')}/><Action title={t.bookingClose} onPress={()=>setAction(null)} secondary/></>}
    {action==='reschedule'&&<><Label kind="title">{t.bookingNewTime}</Label><Label>{t.bookingOriginal}: {formatCyprusInstant(a.startsAt,locale)}</Label><Field editable={!pending.busy} label={t.bookingDate} value={date} onChangeText={value=>{setSelected(null);setDate(value);}} maxLength={10} placeholder="YYYY-MM-DD"/><Row><Chip title="‹" onPress={()=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&setDate(shiftLocalDate(date,-1))}/><Chip title="›" onPress={()=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&setDate(shiftLocalDate(date,1))}/></Row><Choice title={t.bookingAnyStaff} selected={!staff} onPress={()=>setStaff('')}/>{[...new Map([{staffId:a.staffId,staffPublicName:a.staffName},...offers].map(o=>[o.staffId,o])).values()].map(o=><Choice key={o.staffId} title={o.staffPublicName} selected={staff===o.staffId} onPress={()=>setStaff(o.staffId)}/>)}
     <BookingFailure code={searchError}/>{searching?<Label>{t.bookingLoading}</Label>:!offers.length?<Notice>{t.bookingEmpty}</Notice>:null}
     {offers.map(o=><Choice disabled={searching||pending.busy} key={`${o.startsAt}:${o.staffId}`} title={formatCyprusInstant(o.startsAt,locale)} detail={o.staffPublicName} selected={selected===o} onPress={()=>setSelected(o)}/>)}
     {selected&&<Notice>{t.bookingNewTime}: {formatCyprusInstant(selected.startsAt,locale)} · {selected.staffPublicName}</Notice>}<Action title={t.bookingRescheduleConfirm} disabled={!selected||!offers.includes(selected)||searching||pending.busy||pending.blocked||!pending.ready} onPress={()=>void mutate('reschedule')}/>
    </>}
   </>}</Panel>)}
   {!id&&<Row>{offset>0&&<Action title={t.cataloguePrevious} disabled={state.loading} onPress={()=>setOffset(n=>Math.max(0,n-20))} secondary/>}{state.next!==null&&state.next<=10000&&<Action title={t.bookingMore} disabled={state.loading} onPress={()=>setOffset(state.next!)}/>}</Row>}
   <Action title={t.bookingRefresh} onPress={refresh} secondary/>
  </>}
  {id&&<Action title={t.bookingAppointments} href="/appointments"/>}<Action title={t.bookingDiscover} href="/explore" secondary/>
 </Page>;
}
