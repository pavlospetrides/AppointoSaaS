'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {marketplaceProfileSchema} from '@rantelio/contracts';
import type {AvailabilityOffer} from '@rantelio/contracts';
import {canonicalBookingUrl,cyprusDate,shiftLocalDate,formatCyprusInstant} from '@rantelio/api-client';
import {marketplaceCopy} from '@rantelio/i18n';
import {usePreview} from '../components/preview-context';
import {bookingTransport} from '../booking/transport';
export function PublicProfileDetails({slug,businessId}:{slug:string;businessId:string}){
 const {locale,t}=usePreview();const c=marketplaceCopy[locale];const [attempt,setAttempt]=useState(0);
 const [state,setState]=useState<{slug:string;details:ReturnType<typeof marketplaceProfileSchema.parse>|null;offer:AvailabilityOffer|null;error:boolean}|null>(null);
 const [share,setShare]=useState<string|null>(null);const [message,setMessage]=useState('');const [discovery,setDiscovery]=useState('');
 useEffect(()=>{const abort=new AbortController();let current=true;
  const date=cyprusDate();void Promise.allSettled([
   fetch(`/api/marketplace?profile=${encodeURIComponent(slug)}`,{cache:'no-store',signal:abort.signal}).then(async r=>{if(!r.ok)throw Error();const v=await r.json();return v===null?null:marketplaceProfileSchema.parse(v);}),
   bookingTransport.search({businessId,dateFrom:date,dateTo:shiftLocalDate(date,6),limit:1},abort.signal),
  ]).then(([details,offers])=>{if(current)setState({slug,details:details.status==='fulfilled'?details.value:null,offer:offers.status==='fulfilled'?offers.value.offers[0]??null:null,error:details.status==='rejected'});});
  queueMicrotask(()=>{if(current){setShare(canonicalBookingUrl(process.env.NEXT_PUBLIC_SITE_URL??null,slug,location.origin));setDiscovery(new URLSearchParams(location.search).get('discovery')??'');}});
  return()=>{current=false;abort.abort();};
 },[slug,businessId,attempt]);
 const details=state?.slug===slug?state.details:null;const offer=state?.slug===slug?state.offer:null;
 return <>{discovery&&<Link className="button secondary" href={`/explore?discovery=${encodeURIComponent(discovery)}`}>{c.back}</Link>}
 {state?.slug===slug&&state.error&&<section role="alert"><p>{t.catalogueError}</p><button className="button secondary" onClick={()=>setAttempt(n=>n+1)}>{t.retry}</button></section>}
 {details&&<><section className="workspace-panel"><h2>{c.branches} · {c.opening}</h2>{details.branches.map(b=><div key={b.id}><h3>{b.address}</h3><p>{b.city}, {b.district}</p>{b.hours.length?<ul>{b.hours.map((h,i)=><li key={i}>{c.day[h.weekday]}: {h.opens.slice(0,5)}–{h.closes.slice(0,5)}</li>)}</ul>:<p>{c.closed}</p>}</div>)}</section><section className="workspace-panel"><h2>{c.policy}</h2><p>{t.bookingCutoff.replace('{hours}',String(details.policy.cancellationCutoffMinutes/60))}</p><p>{t.bookingLead}: {details.policy.leadMinutes} · {t.bookingHorizon}: {details.policy.horizonDays}</p></section></>}
 {offer&&<section className="workspace-panel"><h2>{c.next}</h2><p>{offer.serviceName} · {formatCyprusInstant(offer.startsAt,locale)} · {offer.staffPublicName}</p></section>}
 {share&&<section className="workspace-panel"><h2>{c.share}</h2><a href={share}>{share}</a><div className="row wrap"><button className="button secondary" onClick={()=>void (navigator.share?navigator.share({url:share}):navigator.clipboard.writeText(share)).catch(()=>setMessage(t.catalogueError))}>{c.share}</button><button className="button secondary" onClick={()=>void navigator.clipboard.writeText(share).then(()=>setMessage(c.copy)).catch(()=>setMessage(t.catalogueError))}>{c.copy}</button></div>{message&&<p role="status">{message}</p>}</section>}
 </>;
}
