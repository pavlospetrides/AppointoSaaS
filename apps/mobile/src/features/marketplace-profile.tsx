import {useEffect,useState} from 'react';
import {Share} from 'react-native';
import {useLocalSearchParams} from 'expo-router';
import {getMarketplaceProfile,searchAvailableAppointments,canonicalBookingUrl,cyprusDate,shiftLocalDate,formatCyprusInstant} from '@rantelio/api-client';
import type {AvailabilityOffer} from '@rantelio/contracts';
import {marketplaceCopy} from '@rantelio/i18n';
import {usePreview} from '../lib/preview-context';
import {authClient} from '../lib/auth-client';
import {Action,Label,Notice,Panel} from '../components/ui';
export function MarketplaceProfile({slug,businessId}:{slug:string;businessId:string}){
 const {locale,t}=usePreview();const c=marketplaceCopy[locale];const params=useLocalSearchParams<{discovery?:string}>();const [attempt,setAttempt]=useState(0);
 const [state,setState]=useState<{slug:string;details:Awaited<ReturnType<typeof getMarketplaceProfile>>;offer:AvailabilityOffer|null;error:boolean}|null>(null);
 const [error,setError]=useState(false);
 useEffect(()=>{const abort=new AbortController();let current=true;const date=cyprusDate();if(authClient)void Promise.allSettled([
  getMarketplaceProfile(authClient,slug,abort.signal),searchAvailableAppointments(authClient,{businessId,dateFrom:date,dateTo:shiftLocalDate(date,6),limit:1},abort.signal),
 ]).then(([details,offers])=>{if(current)setState({slug,details:details.status==='fulfilled'?details.value:null,offer:offers.status==='fulfilled'?offers.value.offers[0]??null:null,error:details.status==='rejected'});});return()=>{current=false;abort.abort();};},[slug,businessId,attempt]);
 const details=state?.slug===slug?state.details:null;const offer=state?.slug===slug?state.offer:null;const configured=process.env.EXPO_PUBLIC_SITE_URL??null;const url=canonicalBookingUrl(configured,slug,configured??'');
 return <>{params.discovery&&<Action title={c.back} secondary href={`/explore?discovery=${encodeURIComponent(params.discovery)}`}/>}{state?.slug===slug&&state.error&&<><Notice>{t.catalogueError}</Notice><Action title={t.retry} onPress={()=>setAttempt(n=>n+1)}/></>}
 {details&&<><Label kind="title">{c.branches} · {c.opening}</Label>{details.branches.map(b=><Panel key={b.id}><Label>{b.address}, {b.city}, {b.district}</Label>{b.hours.length?b.hours.map((h,i)=><Label key={i}>{c.day[h.weekday]}: {h.opens.slice(0,5)}–{h.closes.slice(0,5)}</Label>):<Label>{c.closed}</Label>}</Panel>)}<Panel><Label kind="title">{c.policy}</Label><Label>{t.bookingCutoff.replace('{hours}',String(details.policy.cancellationCutoffMinutes/60))}</Label><Label>{t.bookingLead}: {details.policy.leadMinutes} · {t.bookingHorizon}: {details.policy.horizonDays}</Label></Panel></>}
 {offer&&<Panel><Label kind="title">{c.next}</Label><Label>{offer.serviceName} · {formatCyprusInstant(offer.startsAt,locale)} · {offer.staffPublicName}</Label></Panel>}
 {url&&<Panel><Label>{url}</Label><Action title={c.share} secondary onPress={()=>void Share.share({message:url,url}).catch(()=>setError(true))}/>{error&&<Notice>{t.catalogueError}</Notice>}</Panel>}
 </>;
}
