import {useEffect,useState} from 'react';
import {ActivityIndicator,AppState,View} from 'react-native';
import {useLocalSearchParams,useRouter} from 'expo-router';
import {getPublicBusiness,cyprusDate,formatCyprusInstant,shiftLocalDate} from '@rantelio/api-client';
import {useBookingSelection,usePendingBooking} from '@rantelio/api-client/customer-react';
import type {BookingSelection} from '@rantelio/api-client/customer-react';
import {businessSlugSchema} from '@rantelio/contracts';
import type {BookingErrorCode,PublicBusiness} from '@rantelio/contracts';
import {money,assistantCopy} from '@rantelio/i18n';
import {BookingRecoveryPanel} from './booking-recovery';
import {usePreview} from '../lib/preview-context';
import {useAuth} from '../lib/auth-context';
import {authClient} from '../lib/auth-client';
import {bookingTransport,bookingStorage,bookingRequestKey} from '../lib/booking-client';
import {Action,Chip,Choice,Field,Label,Notice,Page,Panel,Row} from '../components/ui';

export function BookingFailure({code}:{code:string|null}){const {t}=usePreview();if(!code)return null;const key=`bookingError_${code as BookingErrorCode}` as const;return <Notice>{key in t?t[key]:t.bookingUnavailable}</Notice>;}
export function LiveBookingScreen({slug}:{slug:string}){
 const {t}=usePreview();const [business,setBusiness]=useState<PublicBusiness|null|undefined>();const [error,setError]=useState(false);const [attempt,setAttempt]=useState(0);
 useEffect(()=>{const abort=new AbortController();void (businessSlugSchema.safeParse(slug).success&&authClient?getPublicBusiness(authClient,slug,abort.signal):Promise.resolve(null)).then(data=>{if(!abort.signal.aborted){setBusiness(data);setError(false);}},()=>{if(!abort.signal.aborted)setError(true);});return ()=>abort.abort();},[slug,attempt]);
 if(!business)return <Page title={t.bookNow} synthetic={false}>{error?<><Notice>{t.catalogueError}</Notice><Action title={t.retry} onPress={()=>setAttempt(n=>n+1)}/></>:business===undefined?<><ActivityIndicator/><Label>{t.bookingLoading}</Label></>:<><Notice>{t.bookingUnavailable}</Notice><Action title={t.bookingDiscover} href="/explore"/></>}</Page>;
 return <LiveBookingPicker key={business.id} business={business}/>;
}
function LiveBookingPicker({business}:{business:PublicBusiness}){
 const {t,locale}=usePreview();const auth=useAuth();const router=useRouter();const user=auth.access?.profile.id??null;const params=useLocalSearchParams<Record<string,string>>();
 const initial:Partial<BookingSelection>=Object.fromEntries(['locationId','serviceId','staffId','date','startsAt'].flatMap(key=>typeof params[key]==='string'?[[key,params[key]]]:[]));
 const flow=useBookingSelection(bookingTransport,business.id,initial);const mutation=usePendingBooking(bookingTransport,bookingStorage,user);const [confirming,setConfirming]=useState(false);
 // Preserve the original tuple before the ordinary picker refreshes route params.
 const [aiSelection,setAiSelection]=useState(()=>/^\d{1,9}$/.test(params.aiPriceCents??'')?{...initial,priceCents:Number(params.aiPriceCents)}:null);
 const {selection:s,inventory,review}=flow;const change=(patch:Partial<BookingSelection>)=>{if(!confirming&&!mutation.busy){setAiSelection(null);flow.change(patch);}};const options=inventory?.options??[];
 const aiOffer=aiSelection?flow.offers.find(o=>o.businessId===business.id&&o.locationId===aiSelection.locationId&&o.serviceId===aiSelection.serviceId&&o.staffId===aiSelection.staffId&&o.startsAt===aiSelection.startsAt):null;
 const aiStale=Boolean(aiSelection&&inventory&&!flow.loading&&!flow.error&&!aiOffer);
 const aiPriceChanged=Boolean(aiOffer&&aiSelection&&aiOffer.priceCents!==aiSelection.priceCents);
 useEffect(()=>{router.setParams({...s});},[router,s]);
 useEffect(()=>{const listener=AppState.addEventListener('change',state=>{if(state==='active')flow.retry();});return ()=>listener.remove();},[flow]);
 const locations=[...new Map(options.map(o=>[o.locationId,o])).values()];const services=[...new Map(options.filter(o=>o.locationId===s.locationId).map(o=>[o.serviceId,o])).values()];const staff=options.filter(o=>o.locationId===s.locationId&&o.serviceId===s.serviceId);const selected=staff.find(o=>s.staffId==='any'||o.staffId===s.staffId);
 const times=[...new Map(flow.offers.map(o=>[o.startsAt,o])).values()];const min=cyprusDate(inventory?.serverNow);const max=inventory?cyprusDate(new Date(Date.parse(inventory.serverNow)+inventory.policy.horizonDays*86400000).toISOString()):shiftLocalDate(min,60);
 const dateValid=/^\d{4}-\d{2}-\d{2}$/.test(s.date)&&s.date>=min&&s.date<=max;
 async function confirm(){if(confirming||mutation.busy)return;setConfirming(true);try{const intent=await flow.prepare('mobile',bookingRequestKey());if(intent){const result=await mutation.run(intent);if(result)router.replace(`/appointment/${result.id}?confirmed=1`);else {flow.clearReview();flow.retry();await auth.refresh();}}}catch{flow.retry();}finally{setConfirming(false);}}
 const login=async()=>{const path=`/booking/${business.slug}/review?${new URLSearchParams({...s,...(params.discovery?{discovery:params.discovery}:{})})}`;await bookingStorage.setItem('rantelio.booking.return',path);router.push(`/login?next=${encodeURIComponent(path)}`);};
 return <Page title={t.bookNow} synthetic={false}><Label kind="headline">{business.name}</Label><Notice>{t.bookingNotReserved}</Notice><BookingFailure code={flow.error??mutation.error}/>
 {aiStale&&<Notice>{t.bookingError_SLOT_TAKEN}</Notice>}
 {aiPriceChanged&&<><Notice>{assistantCopy[locale].priceChanged}</Notice><Action title={assistantCopy[locale].acceptPrice} secondary onPress={()=>{flow.clearReview();setAiSelection(null);}}/></>}
  {mutation.confirmation?<Panel><Label kind="title">{t.bookingCommitted}</Label><Label>{mutation.confirmation.reference}</Label><Action title={t.bookingDetails} href={`/appointment/${mutation.confirmation.id}`}/></Panel>:mutation.blocked?<BookingRecoveryPanel recovery={mutation} onCommitted={result=>router.replace(`/appointment/${result.id}?confirmed=1`)} onCleared={flow.retry}/>:<>
  {!inventory&&!flow.loading&&<Notice>{t.bookingUnavailable}</Notice>}
  <Label kind="title">{t.bookingLocation}</Label>{locations.map(o=><Choice disabled={confirming||mutation.busy} key={o.locationId} title={`${o.address}, ${o.city}`} selected={s.locationId===o.locationId} onPress={()=>change({locationId:o.locationId,serviceId:'',staffId:'any'})}/>)}
  <Label kind="title">{t.bookingService}</Label>{services.map(o=><Choice disabled={confirming||mutation.busy} key={o.serviceId} title={o.serviceName} detail={`${o.description} · ${o.durationMinutes} ${t.minutes}`} price={money(o.priceCents,locale)} selected={s.serviceId===o.serviceId} onPress={()=>change({serviceId:o.serviceId,staffId:'any'})}/>)}
  {s.serviceId&&<><Label kind="title">{t.bookingStaff}</Label><Choice disabled={confirming||mutation.busy} title={t.bookingAnyStaff} detail={t.bookingAnyAssigned} selected={s.staffId==='any'} onPress={()=>change({staffId:'any'})}/>{staff.map(o=><Choice disabled={confirming||mutation.busy} key={o.staffId} title={o.staffName} selected={s.staffId===o.staffId} onPress={()=>change({staffId:o.staffId})}/>)}</>}
  <Field editable={!confirming&&!mutation.busy} label={t.bookingDate} value={s.date} onChangeText={date=>change({date})} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" maxLength={10}/><Label kind="muted">{min} — {max}</Label><Row><Chip disabled={confirming||mutation.busy} title="‹" onPress={()=>dateValid&&s.date>min&&change({date:shiftLocalDate(s.date,-1)})}/><Chip disabled={confirming||mutation.busy} title={min} onPress={()=>change({date:min})}/><Chip disabled={confirming||mutation.busy} title="›" onPress={()=>dateValid&&s.date<max&&change({date:shiftLocalDate(s.date,1)})}/></Row>
  {flow.loading&&<View accessibilityLiveRegion="polite"><ActivityIndicator/><Label>{t.bookingLoading}</Label></View>}
  {dateValid&&s.serviceId&&!flow.loading&&!flow.error&&times.length===0&&<Notice>{t.bookingEmpty}</Notice>}
  <Label kind="title">{t.bookingTime}</Label><Row>{times.map(o=><Chip disabled={confirming||mutation.busy} key={o.startsAt} title={formatCyprusInstant(o.startsAt,locale)} selected={s.startsAt===o.startsAt} onPress={()=>change({startsAt:o.startsAt})}/>)}</Row>
  <Action title={t.bookingRetry} secondary onPress={flow.retry} disabled={flow.loading}/><Action title={t.bookingReview} disabled={!s.startsAt||flow.loading||!dateValid||confirming||mutation.busy||aiStale||aiPriceChanged} onPress={()=>void flow.reviewSelection()}/>
  {review&&selected&&!aiStale&&!aiPriceChanged&&<Panel><Label kind="title">{t.bookingReview}</Label><Label>{business.name}</Label><Label>{selected.address}, {selected.city}</Label><Label>{review.offer.serviceName}</Label><Label>{s.staffId==='any'?t.bookingAnyStaff:review.offer.staffPublicName}</Label><Label>{formatCyprusInstant(review.offer.startsAt,locale)}</Label><Label>{t.bookingDuration}: {review.offer.durationMinutes}</Label><Label kind="headline">{money(review.offer.priceCents,locale)}</Label><Label>{t.bookingPayVenue}</Label><Notice>{t.bookingCutoff.replace('{hours}',String(review.policy.cancellationCutoffMinutes/60))}</Notice><Label>{t.bookingLead}: {review.policy.leadMinutes} · {t.bookingHorizon}: {review.policy.horizonDays} · {t.bookingGrid}: {review.policy.slotStepMinutes}</Label>
   {!user?<Action title={t.bookingLogin} onPress={()=>void login()}/>:<Action title={confirming||mutation.busy?t.authWorking:t.confirmBooking} disabled={confirming||mutation.busy||!mutation.ready||auth.loading} onPress={()=>void confirm()}/>}
  </Panel>}
  </>}
  <Action title={t.bookingAppointments} href="/appointments" secondary/><Action title={t.bookingDiscover} dismissTo href={params.discovery?`/explore?discovery=${encodeURIComponent(params.discovery)}`:"/explore"} secondary/>
 </Page>;
}
