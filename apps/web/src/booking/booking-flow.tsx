'use client';
import {notifySuccess} from '@rantelio/api-client/feedback';
import {offerBookingPrint} from '@rantelio/api-client';

import {ProfessionalAvatar} from '../business/professional-avatar';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import type {PublicBusiness,BookingErrorCode} from '@rantelio/contracts';
import {cyprusDate,formatCyprusInstant,shiftLocalDate} from '@rantelio/api-client';
import {useBookingSelection,usePendingBooking} from '@rantelio/api-client/customer-react';
import type {BookingSelection} from '@rantelio/api-client/customer-react';
import {money} from '@rantelio/i18n';
import {usePreview} from '../components/preview-context';
import {Footer,Header} from '../components/ui';
import {BookingRecoveryPanel} from './recovery-panel';
import {BusinessProfile} from '../business/public-profile';
import {businessCopy} from '../business/copy';
import {useAuth} from '../auth/client';
import {AuthForm} from '../features/account';
import {bookingStorage,bookingTransport,readBookingBusiness} from './transport';

export function BookingErrorMessage({code}:{code:string|null}){const {t}=usePreview();if(!code)return null;const key=`bookingError_${code as BookingErrorCode}` as const;return <p role="alert">{key in t?t[key]:t.bookingUnavailable}</p>;}
export function LiveBooking({slug}:{slug:string}){
 const {t,locale}=usePreview();const [business,setBusiness]=useState<PublicBusiness|null|undefined>();const [error,setError]=useState(false);const [attempt,setAttempt]=useState(0);
 useEffect(()=>{const abort=new AbortController();void readBookingBusiness(slug,abort.signal).then(data=>{if(!abort.signal.aborted){setBusiness(data);setError(false);}},()=>{if(!abort.signal.aborted)setError(true);});return ()=>abort.abort();},[slug,attempt]);
 if(!business)return <><Header/><main id="main" className="page-container"><h1>{business===null?t.catalogueNotFound:t.bookNow}</h1>{error?<><p role="alert">{businessCopy[locale].network}</p><button className="button" onClick={()=>setAttempt(n=>n+1)}>{t.retry}</button></>:business===undefined?<p role="status">{t.bookingLoading}</p>:<Link href="/explore">{t.bookingDiscover}</Link>}</main><Footer/></>;
 return <BusinessProfile business={business} booking={<BookingPicker key={business.id} business={business}/>}/>;
}
function initialSelection():Partial<BookingSelection>{
 if(typeof window==='undefined')return {};const q=new URLSearchParams(window.location.search);
 return Object.fromEntries(['locationId','serviceId','staffId','date','startsAt'].flatMap(key=>q.has(key)?[[key,q.get(key)!]]:[]));
}
export function BookingPicker({business}:{business:PublicBusiness}){
 const {t,locale}=usePreview();const auth=useAuth();const router=useRouter();const user=auth.access?.profile.id??null;
 const confirmLock=useRef(false),active=useRef(true),actorRef=useRef(user),navigated=useRef(new Set<string>());useLayoutEffect(()=>{actorRef.current=user;},[user]);useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 const navigateConfirmation=(result:Parameters<typeof offerBookingPrint>[1])=>{if(!active.current||!user||actorRef.current!==user||navigated.current.has(result.id))return;navigated.current.add(result.id);notifySuccess('bookingSaved',{actor:user,key:result.id});offerBookingPrint(user,result);router.replace(`/appointment/${result.id}?confirmed=1`);};
 const flow=useBookingSelection(bookingTransport,business.id,initialSelection());const mutation=usePendingBooking(bookingTransport,bookingStorage,user);
 const [confirming,setConfirming]=useState(false);const [authOpen,setAuthOpen]=useState(false);
 const {selection:s,inventory,review}=flow;
 useEffect(()=>{const q=new URLSearchParams();const discovery=new URLSearchParams(location.search).get('discovery');if(discovery)q.set('discovery',discovery);for(const [key,value] of Object.entries(s))if(value)q.set(key,value);history.replaceState(null,'',`${location.pathname}?${q}`);},[s]);
 useEffect(()=>{const pop=()=>{flow.change(initialSelection());};window.addEventListener('popstate',pop);return ()=>window.removeEventListener('popstate',pop);});
 useEffect(()=>{const focus=()=>{if(document.visibilityState==='visible')flow.retry();};window.addEventListener('focus',focus);return ()=>window.removeEventListener('focus',focus);},[flow]);
 const options=inventory?.options??[];const locations=[...new Map(options.map(o=>[o.locationId,o])).values()];const services=[...new Map(options.filter(o=>o.locationId===s.locationId).map(o=>[o.serviceId,o])).values()];const staff=options.filter(o=>o.locationId===s.locationId&&o.serviceId===s.serviceId);
 const times=[...new Map(flow.offers.map(o=>[o.startsAt,o])).values()];
 const min=cyprusDate(inventory?.serverNow);const max=inventory?cyprusDate(new Date(Date.parse(inventory.serverNow)+inventory.policy.horizonDays*86400000).toISOString()):shiftLocalDate(min,60);
 const selected=staff.find(o=>s.staffId==='any'||o.staffId===s.staffId);
 async function confirm(){if(confirmLock.current||confirming||mutation.busy)return;confirmLock.current=true;setConfirming(true);try{const intent=await flow.prepare('web',crypto.randomUUID());if(intent){const result=await mutation.run(intent);if(result){navigateConfirmation(result);}else {flow.clearReview();flow.retry();await auth.refresh();}}}catch{flow.retry();}finally{confirmLock.current=false;if(active.current)setConfirming(false);}}
 if(mutation.confirmation)return <><h2>{t.bookingCommitted}</h2><p>{t.bookingReference}: {mutation.confirmation.reference}</p><Link className="button" href={`/appointment/${mutation.confirmation.id}`}>{t.bookingDetails}</Link></>;
 return <><h2>{t.bookNow}</h2><p>{t.bookingNotReserved}</p>
  <BookingErrorMessage code={flow.error??mutation.error}/>
  {mutation.blocked?<BookingRecoveryPanel recovery={mutation} onCommitted={navigateConfirmation} onCleared={flow.retry}/>:<>
  {!inventory&&!flow.loading&&<p role="status">{t.bookingUnavailable}</p>}
  <fieldset disabled={mutation.busy||confirming}><legend>{t.bookingReview}</legend>
   <label>{t.bookingLocation}<select aria-label={t.bookingLocation} value={s.locationId} onChange={e=>flow.change({locationId:e.target.value,serviceId:'',staffId:'any'})}><option value="">—</option>{locations.map(o=><option key={o.locationId} value={o.locationId}>{o.address}, {o.city}</option>)}</select></label>
   <label>{t.bookingService}<select aria-label={t.bookingService} value={s.serviceId} onChange={e=>flow.change({serviceId:e.target.value,staffId:'any'})}><option value="">—</option>{services.map(o=><option key={o.serviceId} value={o.serviceId}>{o.serviceName} · {money(o.priceCents,locale)} · {o.durationMinutes} {t.minutes}</option>)}</select></label>
   {selected&&<p>{selected.description}</p>}
   <label>{t.bookingStaff}<select aria-label={t.bookingStaff} value={s.staffId} onChange={e=>flow.change({staffId:e.target.value})}><option value="">—</option><option value="any">{t.bookingAnyStaff}</option>{staff.map(o=><option key={o.staffId} value={o.staffId}>{o.staffName}</option>)}</select></label><div style={{display:'flex',flexWrap:'wrap',gap:12}}>{staff.map(person=><span key={person.staffId}><ProfessionalAvatar business={business} staffId={person.staffId} name={person.staffName}/>{person.staffName}</span>)}</div>
   {s.staffId==='any'&&<p>{t.bookingAnyAssigned}</p>}
   <label>{t.bookingDate}<input type="date" min={min} max={max} value={s.date} onChange={e=>flow.change({date:e.target.value})}/></label>
   {flow.loading&&<p role="status">{t.bookingLoading}</p>}
   {s.serviceId&&!flow.loading&&!flow.error&&times.length===0&&<p role="status">{t.bookingEmpty}</p>}
   <div role="group" aria-label={t.bookingTime} className="booking-slot-grid">{times.map(o=><button type="button" className={`chip ${s.startsAt===o.startsAt?'active':''}`} aria-pressed={s.startsAt===o.startsAt} key={o.startsAt} onClick={()=>{flow.change({startsAt:o.startsAt});history.pushState(null,'',`${location.pathname}?${new URLSearchParams({...s,startsAt:o.startsAt})}`);}}>{formatCyprusInstant(o.startsAt,locale)}</button>)}</div>
   <button className="button secondary" disabled={flow.loading} onClick={flow.retry}>{t.bookingRetry}</button>
   <button className="button" disabled={!s.startsAt||flow.loading} onClick={()=>void flow.reviewSelection()}>{t.bookingReview}</button>
  </fieldset>
  {review&&selected&&<section aria-label={t.bookingReview}><h3>{t.bookingReview}</h3><p>{business.name}</p><p>{selected.address}, {selected.city}</p><p>{review.offer.serviceName}</p><p>{s.staffId==='any'?t.bookingAnyStaff:review.offer.staffPublicName}</p><p>{formatCyprusInstant(review.offer.startsAt,locale)}</p><p>{t.bookingDuration}: {review.offer.durationMinutes}</p><p>{t.bookingTotal}: {money(review.offer.priceCents,locale)}</p><p>{t.bookingPayVenue}</p><p>{t.bookingCutoff.replace('{hours}',String(review.policy.cancellationCutoffMinutes/60))}</p><p>{t.bookingLead}: {review.policy.leadMinutes} · {t.bookingHorizon}: {review.policy.horizonDays} · {t.bookingGrid}: {review.policy.slotStepMinutes}</p>
   {!user?<><button className="button" onClick={()=>setAuthOpen(true)}>{t.bookingLogin}</button>{authOpen&&<AuthForm mode="login" onAuthenticated={()=>{setAuthOpen(false);void flow.reviewSelection();}}/>}</>:<button className="button" disabled={mutation.busy||!mutation.ready||confirming||auth.loading||flow.loading} onClick={()=>void confirm()}>{confirming||mutation.busy?t.authWorking:t.confirmBooking}</button>}
  </section>}
  </>}
 </>;
}
