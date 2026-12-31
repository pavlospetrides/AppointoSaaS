'use client';
import {FavoriteButton,Rating} from '../account/customer-account';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {marketplaceQuerySchema,marketplacePageSchema,publicCategorySchema} from '@rantelio/contracts';
import type {MarketplaceQuery,MarketplaceResult} from '@rantelio/contracts';
import {cyprusDate,marketplaceBookingPath,marketplaceTodayQuery,formatCyprusInstant} from '@rantelio/api-client';
import {useMarketplace,useUpcomingAppointment} from '@rantelio/api-client/customer-react';
import {marketplaceCopy,money} from '@rantelio/i18n';
import {eurosToCents} from '@rantelio/domain';
import {Header,Footer} from '../components/ui';
import {usePreview} from '../components/preview-context';
import {businessCopy} from './copy';
import {useAuth} from '../auth/client';
import {bookingTransport} from '../booking/transport';
async function load(query:MarketplaceQuery,signal:AbortSignal){
 const response=await fetch(`/api/marketplace?filters=${encodeURIComponent(JSON.stringify(query))}`,{cache:'no-store',signal});
 if(!response.ok)throw Error(response.status===429?'RATE_LIMITED':'TEMPORARY_FAILURE');return marketplacePageSchema.parse(await response.json());
}
function Card({result:r,discovery}:{result:MarketplaceResult;discovery:string}){
 const {locale,t}=usePreview();const b=r.business;const image=b.media.find(m=>m.kind==='cover'),logo=b.media.find(m=>m.kind==='logo');const href=marketplaceBookingPath(r,false,discovery);
 return <article className="provider-card">{image&&<Link href={href} tabIndex={-1} aria-hidden="true"><Image unoptimized src={`/api/business-media/${image.id}`} alt="" width={650} height={480}/></Link>}<div className="provider-card-body">{logo&&<Image unoptimized src={`/api/business-media/${logo.id}`} alt={b.name} width={48} height={48} style={{objectFit:'contain'}}/>}<span className="muted">{b.categoryName[locale]}</span><h2><Link href={href}>{b.name}</Link></h2><Rating count={b.reviewCount} average={b.averageRating}/><FavoriteButton businessId={b.id} returnTo={`/book/${b.slug}`}/><p>{r.location.address}, {r.location.city}</p><p>{r.service.name} · {money(r.service.priceCents,locale)} · {r.service.durationMinutes} {t.minutes}</p>{r.distanceMeters!==null&&r.distanceMeters!==undefined&&<p>{(r.distanceMeters/1000).toFixed(1)} km</p>}{r.offer&&<p>{formatCyprusInstant(r.offer.startsAt,locale)} · {r.offer.staffPublicName}</p>}<Link className="button secondary" href={href}>{t.bookNow}</Link></div></article>;
}
function Today({query}:{query:MarketplaceQuery}){
 const {locale,t}=usePreview();const c=marketplaceCopy[locale];const today=cyprusDate();const q=marketplaceTodayQuery(query,today);const result=useMarketplace(load,q??{},q!==null);if(!q)return null;
 return <section><h2>{c.today}</h2>{result.loading?<p role="status">{t.catalogueLoading}</p>:result.error?<><p role="alert">{result.errorCode==='RATE_LIMITED'?marketplaceCopy[locale].rateLimited:t.catalogueError}</p><button className="button" onClick={result.retry}>{t.retry}</button></>:<><div className="provider-grid">{result.data?.results.map(r=><Card key={r.business.id} result={r} discovery={JSON.stringify(q)}/>)}</div>{result.data&&!result.data.results.length&&<p>{result.data?.state==='no_businesses'?t.catalogueEmpty:c.noSlots}</p>}</>}</section>;
}
function Upcoming(){const {access}=useAuth();const {t,locale}=usePreview();const a=useUpcomingAppointment(bookingTransport,access?.profile.id??null);return a?<section className="workspace-panel"><h2>{t.upcoming}</h2><Link href={`/appointments/${a.id}`}>{a.businessName} · {a.serviceName} · {formatCyprusInstant(a.startsAt,locale)}</Link></section>:null;}
export function BusinessDirectory({home=false,initialDiscovery=''}:{home?:boolean;initialDiscovery?:string}){
 const {locale,t}=usePreview();const c=marketplaceCopy[locale];
 const initiallyInvalid=()=>{try{if(initialDiscovery)marketplaceQuerySchema.parse(JSON.parse(initialDiscovery));return false;}catch{return true;}};const [blocked,setBlocked]=useState(initiallyInvalid);
 const initial=()=>{try{return marketplaceQuerySchema.parse(initialDiscovery?JSON.parse(initialDiscovery):{});}catch{return marketplaceQuerySchema.parse({});}};
 const [query,setQuery]=useState(initial);const [draft,setDraft]=useState(initial);const [budget,setBudget]=useState(()=>draft.maxPriceCents===null?'':String(draft.maxPriceCents/100));const [originLatitude,setOriginLatitude]=useState(()=>draft.originLatitude===null?'':String(draft.originLatitude));const [originLongitude,setOriginLongitude]=useState(()=>draft.originLongitude===null?'':String(draft.originLongitude));
 const [pageHistory,setPageHistory]=useState<(string|null)[]>([]);const [invalid,setInvalid]=useState(initiallyInvalid);const [categoryError,setCategoryError]=useState(false);const [categoryAttempt,setCategoryAttempt]=useState(0);const [categories,setCategories]=useState<{slug:string;name:{en:string;el:string}}[]>([]);
 const result=useMarketplace(load,query,!blocked);const retry=result.retry;const discovery=JSON.stringify(query);
 useEffect(()=>{const refresh=()=>{if(document.visibilityState==='visible')retry();};document.addEventListener('visibilitychange',refresh);return()=>document.removeEventListener('visibilitychange',refresh);},[retry]);
 useEffect(()=>{if(!blocked)history.replaceState(null,'',`${location.pathname}?discovery=${encodeURIComponent(discovery)}`);},[discovery,blocked]);
 useEffect(()=>{const abort=new AbortController();void fetch('/api/catalogue?marketplaceCategories=1',{cache:'no-store',signal:abort.signal}).then(async r=>{if(!r.ok)throw Error();const v=await r.json();if(!abort.signal.aborted){setCategories(publicCategorySchema.array().parse(v.categories));setCategoryError(false);}}).catch(()=>{if(!abort.signal.aborted)setCategoryError(true);});return()=>abort.abort();},[categoryAttempt]);
 const apply=()=>{try{const next=marketplaceQuerySchema.parse({...draft,maxPriceCents:budget===''?null:eurosToCents(budget),originLatitude:originLatitude.trim()===''?null:Number(originLatitude),originLongitude:originLongitude.trim()===''?null:Number(originLongitude),cursor:null});setPageHistory([]);setQuery(next);setDraft(next);setInvalid(false);setBlocked(false);result.retry();}catch{setInvalid(true);}};
 const clear=()=>{const q=marketplaceQuerySchema.parse({});setDraft(q);setQuery(q);setBudget('');setOriginLatitude('');setOriginLongitude('');setInvalid(false);setBlocked(false);setPageHistory([]);};
 const change=(key:keyof typeof draft,value:unknown)=>setDraft(d=>({...d,[key]:value,cursor:null}));
 return <><Header/><main id="main" className="page-container"><div className="page-heading"><div><h1>{home?t.hero:businessCopy[locale].directory}</h1><p>{t.catalogueIntro}</p></div><Link href="/explore?preview=synthetic">{t.demo}</Link></div>
 {categoryError&&<section role="alert"><p>{t.catalogueError}</p><button className="button secondary" onClick={()=>setCategoryAttempt(n=>n+1)}>{t.retry}</button></section>}
 <form onSubmit={e=>{e.preventDefault();apply();}}><div className="search-form">
 <label>{t.search}<input type="search" value={draft.search} placeholder={t.searchPlaceholder} maxLength={100} onChange={e=>change('search',e.target.value)}/></label>
 <label>{locale==='el'?'\u0394\u03ae\u03bc\u03bf\u03c2 / \u03ba\u03bf\u03b9\u03bd\u03cc\u03c4\u03b7\u03c4\u03b1':'Municipality (exact)'}<input value={draft.city} maxLength={100} onChange={e=>change('city',e.target.value)}/></label>
 <label>{c.district}<select aria-label={locale==='el'?c.district:'District area'} value={draft.district} onChange={e=>setDraft(d=>({...d,city:'',district:e.target.value,cursor:null}))}><option value="">{locale==='el'?'\u038c\u03bb\u03b5\u03c2 \u03bf\u03b9 \u03b5\u03c0\u03b1\u03c1\u03c7\u03af\u03b5\u03c2':'All districts'}</option>{['Limassol','Nicosia','Larnaca','Paphos','Famagusta','Kyrenia'].map(v=><option key={v}>{v}</option>)}</select></label><label>{c.district}<input value={draft.district} maxLength={100} onChange={e=>change('district',e.target.value)}/></label>
 <label>{c.service}<input value={draft.service} maxLength={100} onChange={e=>change('service',e.target.value)}/></label>
 <label>{t.categories}<select value={draft.category} onChange={e=>change('category',e.target.value)}><option value="">{t.all}</option>{categories.map(v=><option key={v.slug} value={v.slug}>{v.name[locale]}</option>)}</select></label>
 <label>{t.budget}<input inputMode="decimal" value={budget} maxLength={12} placeholder={t.anyPrice} onChange={e=>setBudget(e.target.value)}/></label>
 <label>{c.from}<input type="date" value={draft.dateFrom??''} onChange={e=>setDraft(d=>({...d,dateFrom:e.target.value||null,dateTo:e.target.value?d.dateTo??e.target.value:null,cursor:null}))}/></label>
 <label>{c.to}<input type="date" value={draft.dateTo??''} onChange={e=>change('dateTo',e.target.value||null)}/></label>
 <label>{c.timeFrom}<input type="time" value={draft.timeFrom} onChange={e=>change('timeFrom',e.target.value)}/></label>
 <label>{c.timeTo}<input value={draft.timeTo} placeholder="24:00" maxLength={5} onChange={e=>change('timeTo',e.target.value)}/></label>
 <label>{c.latitude}<input inputMode="decimal" value={originLatitude} maxLength={20} onChange={e=>setOriginLatitude(e.target.value)}/></label><label>{c.longitude}<input inputMode="decimal" value={originLongitude} maxLength={20} onChange={e=>setOriginLongitude(e.target.value)}/></label>
 <label>{t.sort}<select value={draft.sort} onChange={e=>change('sort',e.target.value)}><option value="relevance">{c.relevance}</option><option value="earliest">{c.earliest}</option><option value="price">{t.lowestPrice}</option><option value="distance" disabled={!originLatitude||!originLongitude}>{c.distance}</option></select></label>
 <label><input type="checkbox" checked={draft.availableOnly} onChange={e=>change('availableOnly',e.target.checked)}/>{c.available}</label></div>
 <p className="muted">{c.manual} {c.range} {c.coordinates}</p>{invalid&&<p role="alert">{c.invalid}</p>}<div className="row wrap"><button className="button" type="submit">{t.search}</button><button type="button" className="button secondary" onClick={clear}>{t.reset}</button></div></form>
 {result.loading?<p role="status">{t.catalogueLoading}</p>:result.error?<section role="alert"><p>{result.errorCode==='RATE_LIMITED'?marketplaceCopy[locale].rateLimited:t.catalogueError}</p><button className="button" onClick={result.retry}>{t.retry}</button></section>:<><div className="provider-grid">{result.data?.results.map(r=><Card key={r.business.id} result={r} discovery={discovery}/>)}</div>{result.data&&!result.data.results.length&&<p role="status">{result.data?.state==='no_slots'?c.noSlots:t.catalogueEmpty}</p>}</>}
 <button className="button secondary" onClick={result.retry}>{locale==='el'?'\u0391\u03bd\u03b1\u03bd\u03ad\u03c9\u03c3\u03b7':'Refresh'}</button><div className="row wrap">{query.cursor&&<button className="button secondary" onClick={()=>{setQuery(q=>({...q,cursor:pageHistory.at(-1)??null}));setPageHistory(p=>p.slice(0,-1));}}>{t.cataloguePrevious}</button>}{result.data?.nextCursor&&<button className="button secondary" onClick={()=>{setPageHistory(p=>[...p,query.cursor]);setQuery(q=>({...q,cursor:result.data!.nextCursor}));}}>{t.catalogueMore}</button>}</div>
 {home&&!blocked&&<><Upcoming/><Today query={query}/></>}
 </main><Footer/></>;
}
