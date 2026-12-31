'use client';
import {notifySuccess} from '@rantelio/api-client/feedback';
import {BookingConfirmationReceipt} from './confirmation';
import {CustomerReview} from '../account/customer-account';
import {BookingRecoveryPanel} from './recovery-panel';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import type {CustomerAppointment,AvailabilityOffer} from '@rantelio/contracts';
import {BookingError,calendarEvent,cyprusDate,formatCyprusInstant,loadAllSlots} from '@rantelio/api-client';
import {usePendingBooking} from '@rantelio/api-client/customer-react';
import {money} from '@rantelio/i18n';
import {usePreview} from '../components/preview-context';
import {Footer,Header} from '../components/ui';
import {useAuth} from '../auth/client';
import {AuthForm} from '../features/account';
import {bookingStorage,bookingTransport} from './transport';
import {BookingErrorMessage} from './booking-flow';
import {ProfessionalAvatar} from '../business/professional-avatar';

export function AppointmentSummary({appointment:a}:{appointment:CustomerAppointment}){
 const {t,locale}=usePreview();const status={confirmed:t.bookingConfirmed,cancelled:t.bookingCancelled,completed:t.bookingCompleted,no_show:t.bookingNoShow}[a.status];
 return <><h2>{a.serviceName}</h2><p>{a.businessName}</p><p>{t.bookingProvider}: {a.staffName}</p><p>{a.address}, {a.city}</p><p>{formatCyprusInstant(a.startsAt,locale)}</p><p>{t.bookingDuration}: {a.durationMinutes} · {money(a.priceCents,locale)}</p><p>{status}</p><p>{t.bookingReference}: {a.reference}</p><p>{t.bookingCutoff.replace('{hours}',String(a.policy.cancellationCutoffMinutes/60))}</p><p>{t.bookingPayVenue}</p></>;
}
export function CustomerAppointments({id}:{id?:string}){
 const {t,locale}=usePreview();const auth=useAuth();const user=auth.access?.profile.id??null;const refreshAuth=auth.refresh;const [today]=useState(cyprusDate);
 const [justConfirmed]=useState(()=>typeof window!=='undefined'&&new URLSearchParams(window.location.search).get('confirmed')==='1');
 const [view,setView]=useState<'upcoming'|'past'|'cancelled'>('upcoming');const [offset,setOffset]=useState(0);const [attempt,setAttempt]=useState(0);const readKey=id??`${view}:${offset}`;
 const [state,setState]=useState<{owner:string|null;key:string;items:CustomerAppointment[];next:number|null;error:string|null;loading:boolean}>({owner:null,key:"",items:[],next:null,error:null,loading:true});
 const pending=usePendingBooking(bookingTransport,bookingStorage,user);const [cancel,setCancel]=useState(false);
 const [reschedule,setReschedule]=useState(false);const [date,setDate]=useState(cyprusDate());const [staff,setStaff]=useState('');const [offers,setOffers]=useState<AvailabilityOffer[]>([]);const [selected,setSelected]=useState<AvailabilityOffer|null>(null);const [searching,setSearching]=useState(false);const [searchError,setSearchError]=useState<string|null>(null);
 const refresh=()=>{setAttempt(n=>n+1);setCancel(false);setReschedule(false);setSelected(null);};
 useEffect(()=>{const abort=new AbortController();let active=true;
  void (async()=>{if(!user)return;setState(s=>({...s,loading:true,error:null}));try{
   const page=await bookingTransport.appointments(id?{id,limit:1,expectedActorId:user}:{view,limit:20,offset,expectedActorId:user},abort.signal);
   if(active)setState({owner:user,key:readKey,items:page.appointments,next:page.nextOffset,error:null,loading:false});
  }catch(e){if(active){const code=e instanceof BookingError?e.code:'TEMPORARY_FAILURE';if(code==='UNAUTHENTICATED')void refreshAuth();setState(previous=>({owner:user,key:readKey,items:code==='TEMPORARY_FAILURE'&&previous.owner===user&&previous.key===readKey?previous.items:[],next:code==='TEMPORARY_FAILURE'&&previous.owner===user&&previous.key===readKey?previous.next:null,error:code,loading:false}));}}})();
  return ()=>{active=false;abort.abort();};
 },[user,id,view,offset,attempt,readKey,refreshAuth]);
 useEffect(()=>{const focus=()=>{if(document.visibilityState==='visible')setAttempt(n=>n+1);};window.addEventListener('focus',focus);document.addEventListener('visibilitychange',focus);return ()=>{window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',focus);};},[]);
 const items=state.owner===user&&state.key===readKey&&user?state.items:[];const appointment=items[0];const appointmentId=appointment?.id;const appointmentVersion=appointment?.version;
 useEffect(()=>{if(!reschedule||!appointmentId||!appointmentVersion||!user)return;const abort=new AbortController();let active=true;
  void (async()=>{setSearching(true);setOffers([]);setSelected(null);setSearchError(null);try{
   const values=await loadAllSlots(cursor=>bookingTransport.rescheduleSearch(appointmentId,appointmentVersion,{dateFrom:date,dateTo:date,staffId:staff||null,limit:50,cursor,expectedActorId:user},abort.signal));if(active)setOffers(values);
  }catch(e){if(active){setOffers([]);setSearchError(e instanceof BookingError?e.code:'TEMPORARY_FAILURE');}}finally{if(active)setSearching(false);}})();
  return ()=>{active=false;abort.abort();};
 },[reschedule,appointmentId,appointmentVersion,user,date,staff,attempt]);
 async function mutate(operation:'cancel'|'reschedule'){
  if(!appointment||pending.busy||(operation==='reschedule'&&(!selected||!offers.includes(selected)||searching)))return;
  const result=await pending.run(operation==='cancel'?{operation,payload:{id:appointment.id,expectedVersion:appointment.version,idempotencyKey:crypto.randomUUID(),reason:null}}:selected?{operation,payload:{id:appointment.id,expectedVersion:appointment.version,idempotencyKey:crypto.randomUUID(),startsAt:selected.startsAt,staffId:selected.staffId,expectedPriceCents:appointment.priceCents}}:undefined);
  if(result){notifySuccess('bookingUpdated',{actor:user??undefined,key:`${result.id}:${result.version}`});refresh();}else if(!pending.pending)setAttempt(n=>n+1);
 }
 function download(a:CustomerAppointment){const url=URL.createObjectURL(new Blob([calendarEvent(a)],{type:'text/calendar;charset=utf-8'}));const anchor=document.createElement('a');anchor.href=url;anchor.download=`rantelio-${a.id}.ics`;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return <><Header/><main id="main" className="page-container booking-appointments"><h1>{id&&justConfirmed&&appointment?.status==='confirmed'?t.bookingCommitted:id?t.bookingDetails:t.bookingAppointments}</h1>
  {auth.loading?<p role="status">{t.authRestoring}</p>:!user?<><p>{t.bookingLogin}</p><AuthForm mode="login" onAuthenticated={()=>{refresh();}}/></>:<>
   {!id&&<nav aria-label={t.bookingAppointments}>{(['upcoming','past','cancelled'] as const).map(v=><button className={`chip ${v===view?'active':''}`} aria-pressed={v===view} key={v} onClick={()=>{setView(v);setOffset(0);}}>{v==='upcoming'?t.bookingUpcoming:v==='past'?t.bookingPast:t.bookingCancelled}</button>)}</nav>}
   <BookingErrorMessage code={state.error??pending.error}/>
   {(state.loading||state.key!==readKey)&&<p role="status">{t.bookingLoading}</p>}
   {pending.blocked&&<BookingRecoveryPanel recovery={pending} onCommitted={()=>refresh()} onCleared={refresh}/>}
   {pending.confirmation&&<p role="status">{pending.confirmation.status==='cancelled'?t.bookingCancelled:pending.confirmation.status==='confirmed'?t.bookingConfirmed:t.bookingDetails} · {pending.confirmation.reference}</p>}
   {!state.loading&&state.key===readKey&&!state.error&&!items.length&&<p role="status">{t.bookingNoAppointments}</p>}
   {items.map(a=><article className="workspace-panel" key={a.id}><ProfessionalAvatar businessId={a.businessId} businessSlug={a.businessSlug} staffId={a.staffId} name={a.staffName}/>{id&&a.status==='confirmed'&&user?<BookingConfirmationReceipt appointment={a} actor={user} locale={locale}/>:<AppointmentSummary appointment={a}/>}{a.status==='completed'&&<CustomerReview appointmentId={a.id}/>}{!id?<Link className="button secondary" href={`/appointment/${a.id}`}>{t.bookingDetails}</Link>:<>
    <button className="button secondary" onClick={()=>download(a)}>{t.bookingCalendar}</button>
    <Link className="button secondary" href={`/book/${a.businessSlug}?locationId=${a.locationId}&serviceId=${a.serviceId}&staffId=${a.staffId}`}>{t.bookingRebook}</Link>
    {a.status==='confirmed'&&<><button className="button secondary" disabled={pending.busy||pending.blocked} onClick={()=>{setCancel(true);setReschedule(false);}}>{t.bookingCancel}</button><button className="button secondary" disabled={pending.busy||pending.blocked} onClick={()=>{setReschedule(true);setCancel(false);setStaff(a.staffId);setDate(cyprusDate(a.startsAt));}}>{t.bookingReschedule}</button></>}
    {cancel&&<section aria-label={t.bookingCancelReview}><h3>{t.bookingCancelReview}</h3><p>{t.bookingCancelQuestion}</p><button className="button" disabled={pending.busy||pending.blocked||!pending.ready} onClick={()=>void mutate('cancel')}>{t.bookingCancelReview}</button><button className="button secondary" onClick={()=>setCancel(false)}>{t.bookingClose}</button></section>}
    {reschedule&&<section aria-label={t.bookingNewTime}><h3>{t.bookingNewTime}</h3><p>{t.bookingOriginal}: {formatCyprusInstant(a.startsAt,locale)}</p><label>{t.bookingDate}<input disabled={pending.busy} type="date" value={date} min={today} max={new Date(Date.parse(today+'T12:00:00Z')+a.policy.horizonDays*86400000).toISOString().slice(0,10)} onChange={e=>setDate(e.target.value)}/></label><label>{t.bookingStaff}<select disabled={pending.busy} aria-label={t.bookingStaff} value={staff} onChange={e=>setStaff(e.target.value)}><option value="">{t.bookingAnyStaff}</option>{[...new Map([{staffId:a.staffId,staffPublicName:a.staffName},...offers].map(o=>[o.staffId,o])).values()].map(o=><option key={o.staffId} value={o.staffId}>{o.staffPublicName}</option>)}</select></label>
     <BookingErrorMessage code={searchError}/>{searching?<p>{t.bookingLoading}</p>:offers.length===0?<p>{t.bookingEmpty}</p>:null}<div className="booking-slot-grid">{offers.map(o=><button key={`${o.startsAt}:${o.staffId}`} disabled={searching||pending.busy} className={`chip ${selected===o?'active':''}`} aria-pressed={selected===o} onClick={()=>setSelected(o)}>{formatCyprusInstant(o.startsAt,locale)} · {o.staffPublicName}</button>)}</div>
     {selected&&<p>{t.bookingNewTime}: {formatCyprusInstant(selected.startsAt,locale)} · {selected.staffPublicName}</p>}<button className="button" disabled={!selected||!offers.includes(selected)||searching||pending.busy||pending.blocked||!pending.ready} onClick={()=>void mutate('reschedule')}>{t.bookingRescheduleConfirm}</button>
    </section>}
   </>}</article>)}
   {!id&&<><button className="button secondary" disabled={!offset||state.loading} onClick={()=>setOffset(n=>Math.max(0,n-20))}>{t.cataloguePrevious}</button>{state.next!==null&&state.next<=10000&&<button className="button" disabled={state.loading} onClick={()=>setOffset(state.next!)}>{t.bookingMore}</button>}</>}
   <button className="button secondary" onClick={refresh}>{t.bookingRefresh}</button>
  </>}
  {id&&<Link className="button" href="/appointments">{t.bookingAppointments}</Link>}<Link className="button secondary" href="/explore">{t.bookingDiscover}</Link>
 </main><Footer/></>;
}
