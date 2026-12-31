import {notifySuccess} from '@rantelio/api-client/feedback';
import {intentionalNavigation,modeTicket,modeTicketCurrent} from '../lib/native-mode';
import {offerBookingPrint,cyprusDate,formatCyprusInstant,shiftLocalDate} from '@rantelio/api-client';
import {ProfessionalAvatar} from '../components/professional-avatar';
import {BookingTimeView} from '../components/booking-time-view';
import {useCalendarDays} from './booking-calendar-data';
import {boundedCalendarDate,uniqueTimes,offerTimeLabels} from './booking-calendar-model';
import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {ActivityIndicator,AppState} from 'react-native';
import {useFocusEffect,useLocalSearchParams,useRouter} from 'expo-router';

import {useBookingSelection,usePendingBooking} from '@rantelio/api-client/customer-react';
import type {BookingSelection} from '@rantelio/api-client/customer-react';
import {useProfileBusiness} from './profile-data';
import type {BookingErrorCode,PublicBusiness} from '@rantelio/contracts';
import {money,assistantCopy,calendarCopy} from '@rantelio/i18n';
import {BookingRecoveryPanel} from './booking-recovery';
import {usePreview} from '../lib/preview-context';
import {useAuth} from '../lib/auth-context';
import {bookingTransport,bookingStorage,bookingRequestKey} from '../lib/booking-client';
import {Action,Choice,Label,Notice,Page,Panel,Row} from '../components/ui';

export function BookingFailure({code}:{code:string|null}){const {t}=usePreview();if(!code)return null;const key=`bookingError_${code as BookingErrorCode}` as const;return <Notice>{key in t?t[key]:t.bookingUnavailable}</Notice>;}
export function LiveBookingScreen({slug}:{slug:string}){
 const {t}=usePreview();const {business,error,retry}=useProfileBusiness(slug,false);
 if(!business)return <Page title={t.bookNow} synthetic={false}>{error?<><Notice>{t.catalogueError}</Notice><Action title={t.retry} onPress={retry}/></>:business===undefined?<><ActivityIndicator/><Label>{t.bookingLoading}</Label></>:<><Notice>{t.bookingUnavailable}</Notice><Action title={t.bookingDiscover} href="/explore"/></>}</Page>;
 return <LiveBookingPicker key={business.id} business={business}/>;
}
function LiveBookingPicker({business}:{business:PublicBusiness}){
 const {t,locale}=usePreview();const auth=useAuth();const router=useRouter();const user=auth.access?.profile.id??null;const params=useLocalSearchParams<Record<string,string>>();
 const initial:Partial<BookingSelection>=Object.fromEntries(['locationId','serviceId','staffId','date','startsAt'].flatMap(key=>typeof params[key]==='string'?[[key,params[key]]]:[]));
 const confirmLock=useRef(false),activeScreen=useRef(true),actorRef=useRef(user),navigated=useRef(new Set<string>());useLayoutEffect(()=>{actorRef.current=user;},[user]);useFocusEffect(useCallback(()=>{activeScreen.current=true;return()=>{activeScreen.current=false;};},[]));
 const navigateConfirmation=(result:Parameters<typeof offerBookingPrint>[1])=>{if(!activeScreen.current||!user||actorRef.current!==user||navigated.current.has(result.id))return;navigated.current.add(result.id);notifySuccess('bookingSaved',{actor:user,key:result.id});offerBookingPrint(user,result);intentionalNavigation('booking-confirmation');router.replace(`/appointment/${result.id}?confirmed=1`);};
 const flow=useBookingSelection(bookingTransport,business.id,initial);const mutation=usePendingBooking(bookingTransport,bookingStorage,user);const [confirming,setConfirming]=useState(false);const [staleSelection,setStaleSelection]=useState(false);const previousSelection=useRef<{key:string;instant:string}|null>(null);
 // Preserve the original tuple before the ordinary picker refreshes route params.
 const [aiSelection,setAiSelection]=useState(()=>/^\d{1,9}$/.test(params.aiPriceCents??'')?{...initial,priceCents:Number(params.aiPriceCents)}:null);
 const {selection:s,inventory,review}=flow;const change=(patch:Partial<BookingSelection>)=>{if(!confirming&&!mutation.busy){setAiSelection(null);previousSelection.current=null;setStaleSelection(false);flow.change(patch);}};const options=inventory?.options??[];
 const aiOffer=aiSelection?flow.offers.find(o=>o.businessId===business.id&&o.locationId===aiSelection.locationId&&o.serviceId===aiSelection.serviceId&&o.staffId===aiSelection.staffId&&o.startsAt===aiSelection.startsAt):null;
 const aiStale=Boolean(aiSelection&&inventory&&!flow.loading&&!flow.error&&!aiOffer);
 const aiPriceChanged=Boolean(aiOffer&&aiSelection&&aiOffer.priceCents!==aiSelection.priceCents);
 useEffect(()=>{router.setParams({...s});},[router,s]);
 useEffect(()=>{const listener=AppState.addEventListener('change',state=>{if(state==='active')flow.retry();});return ()=>listener.remove();},[flow]);
 const locations=[...new Map(options.map(o=>[o.locationId,o])).values()];const services=[...new Map(options.filter(o=>o.locationId===s.locationId).map(o=>[o.serviceId,o])).values()];const staff=options.filter(o=>o.locationId===s.locationId&&o.serviceId===s.serviceId);const selected=staff.find(o=>s.staffId==='any'||o.staffId===s.staffId);
 const times=uniqueTimes(flow.offers.filter(o=>o.businessId===business.id&&o.locationId===s.locationId&&o.serviceId===s.serviceId&&(s.staffId==='any'||o.staffId===s.staffId)&&o.localStart.slice(0,10)===s.date));const min=cyprusDate(inventory?.serverNow);const max=inventory?cyprusDate(new Date(Date.parse(inventory.serverNow)+inventory.policy.horizonDays*86400000).toISOString()):shiftLocalDate(min,60);
 const [requestedMonth,setMonth]=useState(()=>s.date);const safeDate=boundedCalendarDate(s.date,min,max);const month=`${boundedCalendarDate(requestedMonth,min,max).slice(0,7)}-01`;
 useEffect(()=>{if(inventory&&s.date!==safeDate)flow.change({date:safeDate});},[inventory,s.date,safeDate,flow]);const [editing,setEditing]=useState(false);
 const calendar=useCalendarDays({businessId:business.id,locationId:s.locationId,serviceId:s.serviceId,staffId:s.staffId},month,min,max,inventory);
 const latest=useRef({flow,calendar});const focused=useRef(false);
 useEffect(()=>{latest.current={flow,calendar};});
 useFocusEffect(useCallback(()=>{if(focused.current){latest.current.flow.retry();latest.current.calendar.retry();}focused.current=true;},[]));
 const dateValid=/^\d{4}-\d{2}-\d{2}$/.test(s.date)&&s.date>=min&&s.date<=max;
 async function confirm(){if(confirmLock.current||confirming||mutation.busy)return;confirmLock.current=true;const ticket=modeTicket();setConfirming(true);try{const intent=await flow.prepare('mobile',bookingRequestKey());if(intent){const result=await mutation.run(intent);if(result){if(user&&modeTicketCurrent(ticket,user))navigateConfirmation(result);}else {flow.clearReview();flow.retry();await auth.refresh();}}}catch{flow.retry();}finally{confirmLock.current=false;if(activeScreen.current)setConfirming(false);}}
 const login=async()=>{const path=`/booking/${business.slug}/review?${new URLSearchParams({...s,...(params.discovery?{discovery:params.discovery}:{})})}`;await bookingStorage.setItem('rantelio.booking.return',path);router.push(`/login?next=${encodeURIComponent(path)}`);};
 useEffect(()=>{
  const key=JSON.stringify([business.id,s.locationId,s.serviceId,s.staffId,s.date]);const previous=previousSelection.current;
  if(previous?.key===key&&previous.instant&&!s.startsAt&&!flow.loading)setStaleSelection(true);
  previousSelection.current={key,instant:s.startsAt};
 },[business.id,s.locationId,s.serviceId,s.staffId,s.date,s.startsAt,flow.loading]);
 const current=times.find(o=>o.startsAt===s.startsAt);
 const labels=offerTimeLabels(times,locale);const timeLabel=(instant:string)=>labels.get(instant)??'';
 if(selected&&!editing&&!review&&!mutation.blocked&&!mutation.confirmation)return <BookingTimeView business={business.name} service={selected.serviceName} location={`${selected.address}, ${selected.city}`} staff={s.staffId==='any'?t.bookingAnyStaff:selected.staffName} price={current?.priceCents??selected.priceCents} duration={current?.durationMinutes??selected.durationMinutes} month={month} date={safeDate} min={min} max={max} today={min} days={calendar.days} monthLoading={calendar.loading} monthError={!!calendar.error} slotLoading={flow.loading} slotError={!!flow.error} limited={!!calendar.limited} choices={times.map(o=>({key:o.startsAt,label:timeLabel(o.startsAt),selected:s.startsAt===o.startsAt,onPress:()=>change({startsAt:o.startsAt})}))} selectedTime={current?timeLabel(current.startsAt):''} canContinue={!!current&&!flow.loading&&!flow.error&&dateValid&&!confirming&&!mutation.busy&&!aiStale&&!aiPriceChanged} onDate={date=>change({date})} onMonth={value=>{setMonth(value);change({date:value<min?min:value});}} onBack={()=>router.canGoBack()?router.back():router.replace(`/business/${business.slug}`)} onEdit={()=>setEditing(true)} retry={()=>{calendar.retry();flow.retry();}} onContinue={()=>void flow.reviewSelection()}>{s.staffId!=='any'&&<ProfessionalAvatar business={business} staffId={selected.staffId} name={selected.staffName}/>}<BookingFailure code={flow.error??mutation.error}/>{staleSelection&&<Notice>{calendarCopy[locale].stale}</Notice>}{aiStale&&<Notice>{t.bookingError_SLOT_TAKEN}</Notice>}{aiPriceChanged&&<><Notice>{assistantCopy[locale].priceChanged}</Notice><Action title={assistantCopy[locale].acceptPrice} onPress={()=>{flow.clearReview();setAiSelection(null);}}/></>}</BookingTimeView>;
 return <Page title={t.bookNow} synthetic={false}><Label kind="headline">{business.name}</Label><Notice>{t.bookingNotReserved}</Notice><BookingFailure code={flow.error??mutation.error}/>
 {aiStale&&<Notice>{t.bookingError_SLOT_TAKEN}</Notice>}
 {aiPriceChanged&&<><Notice>{assistantCopy[locale].priceChanged}</Notice><Action title={assistantCopy[locale].acceptPrice} secondary onPress={()=>{flow.clearReview();setAiSelection(null);}}/></>}
  {mutation.confirmation?<Panel><Label kind="title">{t.bookingCommitted}</Label><Label>{mutation.confirmation.reference}</Label><Action title={t.bookingDetails} href={`/appointment/${mutation.confirmation.id}`}/></Panel>:mutation.blocked?<BookingRecoveryPanel recovery={mutation} onCommitted={navigateConfirmation} onCleared={flow.retry}/>:<>
  {!inventory&&!flow.loading&&<Notice>{t.bookingUnavailable}</Notice>}
  <Label kind="title">{t.bookingLocation}</Label>{locations.map(o=><Choice disabled={confirming||mutation.busy} key={o.locationId} title={`${o.address}, ${o.city}`} selected={s.locationId===o.locationId} onPress={()=>change({locationId:o.locationId,serviceId:'',staffId:'any'})}/>)}
  <Label kind="title">{t.bookingService}</Label>{services.map(o=><Choice disabled={confirming||mutation.busy} key={o.serviceId} title={o.serviceName} detail={`${o.description} · ${o.durationMinutes} ${t.minutes}`} price={money(o.priceCents,locale)} selected={s.serviceId===o.serviceId} onPress={()=>{change({serviceId:o.serviceId,staffId:'any'});setEditing(false);}}/>)}
  {s.serviceId&&<><Label kind="title">{t.bookingStaff}</Label><Choice disabled={confirming||mutation.busy} title={t.bookingAnyStaff} detail={t.bookingAnyAssigned} selected={s.staffId==='any'} onPress={()=>change({staffId:'any'})}/>{staff.map(o=><Row key={o.staffId}><ProfessionalAvatar business={business} staffId={o.staffId} name={o.staffName}/><Choice disabled={confirming||mutation.busy} key={o.staffId} title={o.staffName} selected={s.staffId===o.staffId} onPress={()=>change({staffId:o.staffId})}/></Row>)}</>}
  {selected&&!review&&<Action title={t.continue} onPress={()=>setEditing(false)}/>}
  {review&&selected&&!aiStale&&!aiPriceChanged&&<Panel><Label kind="title">{t.bookingReview}</Label><Label>{business.name}</Label><Label>{selected.address}, {selected.city}</Label><Label>{review.offer.serviceName}</Label><ProfessionalAvatar business={business} staffId={review.offer.staffId} name={review.offer.staffPublicName}/><Label>{s.staffId==='any'?t.bookingAnyStaff:review.offer.staffPublicName}</Label><Label>{formatCyprusInstant(review.offer.startsAt,locale)}</Label><Label>{t.bookingDuration}: {review.offer.durationMinutes}</Label><Label kind="headline">{money(review.offer.priceCents,locale)}</Label><Label>{t.bookingPayVenue}</Label><Notice>{t.bookingCutoff.replace('{hours}',String(review.policy.cancellationCutoffMinutes/60))}</Notice><Label>{t.bookingLead}: {review.policy.leadMinutes} · {t.bookingHorizon}: {review.policy.horizonDays} · {t.bookingGrid}: {review.policy.slotStepMinutes}</Label>
   {!user?<Action title={t.bookingLogin} onPress={()=>void login()}/>:<Action title={confirming||mutation.busy?t.authWorking:t.confirmBooking} disabled={confirming||mutation.busy||!mutation.ready||auth.loading} onPress={()=>void confirm()}/>}
  </Panel>}
  </>}
  <Action title={t.bookingAppointments} href="/appointments" secondary/><Action title={t.bookingDiscover} dismissTo href={params.discovery?`/explore?discovery=${encodeURIComponent(params.discovery)}`:"/explore"} secondary/>
 </Page>;
}
