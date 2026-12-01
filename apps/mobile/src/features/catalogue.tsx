import { useEffect,useState } from 'react';
import { ActivityIndicator,Linking,ScrollView,View } from 'react-native';
import { Image } from 'expo-image';
import { z } from 'zod';
import { getPublicBusiness,listPublicBusinesses,listPublicCategories } from '@rantelio/api-client';
import type { PublicBusiness } from '@rantelio/contracts';
import { businessSlugSchema,publicCategorySchema } from '@rantelio/contracts';
import { authClient } from '../lib/auth-client';
import { usePreview } from '../lib/preview-context';
import { Action,Chip,Field,Label,Notice,Page,Panel,Row } from '../components/ui';

type Category=z.infer<typeof publicCategorySchema>;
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
function LiveCard({business}:{business:PublicBusiness}){
  const {t,locale}=usePreview();const photo=business.media.find(m=>m.kind==='cover')??business.media.find(m=>m.kind==='logo');
  return <Panel>{photo&&<BusinessImage media={photo} name={business.name} height={180}/>}<Label kind="small">{business.categoryName[locale]}</Label><Label kind="title">{business.name}</Label>{business.location&&<Label kind="muted">{business.location.city}</Label>}<Action title={`${t.view}: ${business.name}`} href={`/business/${business.slug}`} secondary/></Panel>;
}

export function LiveCatalogue({home=false,initialQuery='',initialCategory=''}:{home?:boolean;initialQuery?:string;initialCategory?:string}){
  const {t,locale}=usePreview();const [search,setSearch]=useState(initialQuery);const [city,setCity]=useState('');const [category,setCategory]=useState(initialCategory);
  const [query,setQuery]=useState({search:initialQuery,city:'',category:initialCategory,limit:24,offset:0});
  const list=useRemote(signal=>authClient?listPublicBusinesses(authClient,query,signal):Promise.reject(new Error('unconfigured')),JSON.stringify(query));
  const categories=useRemote(signal=>authClient?listPublicCategories(authClient,signal):Promise.resolve([] as Category[]),'categories');
  const submit=()=>setQuery({search:search.trim(),city:city.trim(),category,limit:24,offset:0});
  return <Page title={home?t.home:t.explore} synthetic={false}><Label kind="headline" accessibilityRole="header">{home?t.hero:t.catalogueTitle}</Label><Label kind="muted">{t.catalogueIntro}</Label>
    {!authClient?<Notice>{t.catalogueUnavailable}</Notice>:<>
      <Field label={t.search} placeholder={t.searchPlaceholder} value={search} onChangeText={setSearch} maxLength={100} returnKeyType="search" onSubmitEditing={submit}/>
      <Field label={t.city} placeholder={t.catalogueAllCities} value={city} onChangeText={setCity} maxLength={100} returnKeyType="search" onSubmitEditing={submit}/>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:8}}><Chip title={t.all} selected={!category} onPress={()=>{setCategory('');setQuery(q=>({...q,category:'',offset:0}));}}/>{categories.data?.map(item=><Chip key={item.id} title={item.name[locale]} selected={category===item.slug} onPress={()=>{setCategory(item.slug);setQuery(q=>({...q,category:item.slug,offset:0}));}}/>)}</ScrollView>
      {categories.error&&<Failure retry={categories.retry}/>}<Action title={t.search} onPress={submit}/>
      {list.loading&&<Loading/>}{list.error&&<Failure retry={list.retry}/>}
      {list.data?.length===0&&!list.loading&&<Panel><Label>{t.catalogueEmpty}</Label><Action title={t.reset} secondary onPress={()=>{setSearch('');setCity('');setCategory('');setQuery({search:'',city:'',category:'',limit:24,offset:0});}}/></Panel>}
      {list.data?.map(business=><LiveCard key={business.id} business={business}/>)}
      <Row>{query.offset>0&&<Action title={t.cataloguePrevious} disabled={list.loading} secondary onPress={()=>setQuery(q=>({...q,offset:Math.max(0,q.offset-q.limit)}))}/>}<>{list.data?.length===query.limit&&query.offset+query.limit<=10000&&<Action title={t.catalogueMore} disabled={list.loading} secondary onPress={()=>setQuery(q=>({...q,offset:q.offset+q.limit}))}/>}</></Row>
    </>}
  </Page>;
}
export function LiveBusiness({slug}:{slug:string}){
  const {t,locale}=usePreview();const valid=businessSlugSchema.safeParse(slug).success;
  const result=useRemote(signal=>valid&&authClient?getPublicBusiness(authClient,slug,signal):Promise.resolve(null),slug);
  const business=result.data;const cover=business?.media.find(m=>m.kind==='cover');const logo=business?.media.find(m=>m.kind==='logo');
  return <Page title={business?.name??t.businessProfile} synthetic={false}>
    {!authClient?<Notice>{t.catalogueUnavailable}</Notice>:<>
      {result.loading&&<Loading/>}{result.error&&<Failure retry={result.retry}/>}
      {business===null&&!result.loading&&<Panel><Label kind="title">{t.catalogueNotFound}</Label><Action title={t.exploreAction} href="/explore"/></Panel>}
      {business&&<>{cover&&<BusinessImage media={cover} name={business.name} height={240}/>}<>{logo&&<View style={{width:96}}><BusinessImage media={logo} name={business.name} height={96}/></View>}</>
        <Label kind="small">{business.categoryName[locale]} · {t.cataloguePublished}</Label><Label kind="headline" accessibilityRole="header">{business.name}</Label>
        {business.verificationState!=='verified'&&<Label kind="small">{t.catalogueUnverified}</Label>}
        <Panel><Label kind="title">{t.about}</Label><Label>{business.description}</Label></Panel>
        {business.services.length>0&&<><Label kind="title">{t.services}</Label>{business.services.map(service=><Panel key={service.id}><Label kind="title">{service.name}</Label><Label>{service.description}</Label><Label>{new Intl.NumberFormat(locale==='el'?'el-CY':'en-CY',{style:'currency',currency:'EUR'}).format(service.priceCents/100)} · {service.durationMinutes} {locale==='el'?'λεπτά':'minutes'}</Label></Panel>)}</>}
        {business.staff.length>0&&<Panel><Label kind="title">{t.staff}</Label>{business.staff.map(person=><Label key={person.id}>{person.name}</Label>)}</Panel>}
        {business.location&&<Panel><Label kind="title">{t.location}</Label><Label>{business.location.address}</Label><Label>{business.location.city}, {business.location.district}</Label><Label kind="small">{business.location.timezone}</Label></Panel>}
        <Panel><Label>{business.publicContact.phone}</Label>{business.publicContact.email?<Action title={business.publicContact.email} secondary onPress={()=>void Linking.openURL(`mailto:${business.publicContact.email}`)}/>:null}{business.publicContact.website?<Action title={business.publicContact.website} secondary onPress={()=>void Linking.openURL(business.publicContact.website)}/>:null}</Panel>
        {business.media.some(m=>m.kind==='gallery')&&<><Label kind="title">{t.catalogueGallery}</Label>{business.media.filter(m=>m.kind==='gallery').map(media=><BusinessImage key={media.id} media={media} name={business.name} height={220}/>)}</>}
        <Notice>{t.catalogueIntro}</Notice><Action title={t.catalogueBookingUnavailable} disabled/><Action title={t.exploreAction} href="/explore" secondary/>
      </>}
    </>}
  </Page>;
}
