import {FavoriteButton,PublicReviews} from './customer-account';
import {MarketplaceProfile} from './marketplace-profile';
import {useLocalSearchParams} from 'expo-router';
import { useEffect,useState } from 'react';
import { ActivityIndicator,Linking,View } from 'react-native';
import { Image } from 'expo-image';
import { getPublicBusiness } from '@rantelio/api-client';
import type { PublicBusiness } from '@rantelio/contracts';
import { businessSlugSchema } from '@rantelio/contracts';
import { authClient } from '../lib/auth-client';
import { usePreview } from '../lib/preview-context';
import { Action,Label,Notice,Page,Panel } from '../components/ui';

type Remote<T>={requestKey:string;data:T|undefined;error:boolean};
function useRemote<T>(load:(signal:AbortSignal)=>Promise<T>,key:string) {
  const [state,setState]=useState<Remote<T>>({requestKey:'',data:undefined,error:false});
  const [attempt,setAttempt]=useState(0);
  const requestKey=`${key}:${attempt}`;
  useEffect(()=>{
    const controller=new AbortController();let current=true;
    void load(controller.signal).then(data=>{if(current)setState({requestKey,data,error:false});},()=>{if(current)setState(previous=>({...previous,requestKey,error:true}));});
    return ()=>{current=false;controller.abort();};
    // The serializable key describes every captured input, including a retry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[requestKey]);
  return {data:state.requestKey===requestKey&&!state.error?state.data:undefined,loading:state.requestKey!==requestKey,error:state.requestKey===requestKey&&state.error,retry:()=>setAttempt(value=>value+1)};
}
function mediaUrl(id:string):string|null {
  const configured=process.env.EXPO_PUBLIC_SITE_URL;
  if(!configured)return null;
  try { const base=new URL(configured);if(!['http:','https:'].includes(base.protocol)||base.username||base.password)return null;return `${base.origin}/api/business-media/${encodeURIComponent(id)}`; }catch{return null;}
}
function BusinessImage({media,name,height}:{media:PublicBusiness['media'][number];name:string;height:number}) {
  const {t}=usePreview();const source=mediaUrl(media.id);const [failed,setFailed]=useState(false);
  if(!source || failed)return <Notice>{t.catalogueMediaUnavailable}</Notice>;
  return <Image source={{uri:source}} cachePolicy="none" contentFit="cover" style={{height,width:'100%',borderRadius:18}} accessibilityLabel={name} onError={()=>setFailed(true)} />;
}
function Loading(){const {t,colors}=usePreview();return <View accessibilityLiveRegion="polite" style={{gap:12}}><ActivityIndicator color={colors.accent}/><Label>{t.catalogueLoading}</Label></View>;}
function Failure({retry}:{retry:()=>void}){const {t}=usePreview();return <Panel><Label accessibilityRole="alert">{t.catalogueError}</Label><Action title={t.retry} onPress={retry}/></Panel>;}
export {LiveCatalogue} from './marketplace';
export function LiveBusiness({slug}:{slug:string}){
  const {discovery}=useLocalSearchParams<{discovery?:string}>();const {t,locale}=usePreview();const valid=businessSlugSchema.safeParse(slug).success;
  const result=useRemote(signal=>valid&&authClient?getPublicBusiness(authClient,slug,signal):Promise.resolve(null),slug);
  const business=result.data;const cover=business?.media.find(m=>m.kind==='cover');const logo=business?.media.find(m=>m.kind==='logo');
  return <Page title={business?.name??t.businessProfile} synthetic={false}>
    {!authClient?<Notice>{t.catalogueUnavailable}</Notice>:<>
      {result.loading&&<Loading/>}{result.error&&<Failure retry={result.retry}/>}
      {business===null&&!result.loading&&<Panel><Label kind="title">{t.catalogueNotFound}</Label><Action title={t.exploreAction} href="/explore"/></Panel>}
      {business&&<>{cover&&<BusinessImage media={cover} name={business.name} height={240}/>}<>{logo&&<View style={{width:96}}><BusinessImage media={logo} name={business.name} height={96}/></View>}</>
        <Label kind="small">{business.categoryName[locale]} · {t.cataloguePublished}</Label><Label kind="headline" accessibilityRole="header">{business.name}</Label><FavoriteButton businessId={business.id} returnTo={`/business/${business.slug}`}/><PublicReviews businessId={business.id}/>
        {business.verificationState!=='verified'&&<Label kind="small">{t.catalogueUnverified}</Label>}
        <MarketplaceProfile slug={business.slug} businessId={business.id}/>
        <Panel><Label kind="title">{t.about}</Label><Label>{business.description}</Label></Panel>
        {business.services.length>0&&<><Label kind="title">{t.services}</Label>{business.services.map(service=><Panel key={service.id}><Label kind="title">{service.name}</Label><Label>{service.description}</Label><Label>{new Intl.NumberFormat(locale==='el'?'el-CY':'en-CY',{style:'currency',currency:'EUR'}).format(service.priceCents/100)} · {service.durationMinutes} {locale==='el'?'λεπτά':'minutes'}</Label></Panel>)}</>}
        {business.staff.length>0&&<Panel><Label kind="title">{t.staff}</Label>{business.staff.map(person=><Label key={person.id}>{person.name}</Label>)}</Panel>}
        {business.location&&<Panel><Label kind="title">{t.location}</Label><Label>{business.location.address}</Label><Label>{business.location.city}, {business.location.district}</Label><Label kind="small">{business.location.timezone}</Label></Panel>}
        <Panel><Label>{business.publicContact.phone}</Label>{business.publicContact.email?<Action title={business.publicContact.email} secondary onPress={()=>void Linking.openURL(`mailto:${business.publicContact.email}`)}/>:null}{business.publicContact.website?<Action title={business.publicContact.website} secondary onPress={()=>void Linking.openURL(business.publicContact.website)}/>:null}</Panel>
        {business.media.some(m=>m.kind==='gallery')&&<><Label kind="title">{t.catalogueGallery}</Label>{business.media.filter(m=>m.kind==='gallery').map(media=><BusinessImage key={media.id} media={media} name={business.name} height={220}/>)}</>}
        <Action title={t.bookNow} href={`/booking/${business.slug}/service${discovery?`?discovery=${encodeURIComponent(discovery)}`:""}`}/><Action title={t.exploreAction} href="/explore" secondary/>
      </>}
    </>}
  </Page>;
}
