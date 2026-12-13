import {FavoriteButton,Rating} from './customer-account';
import {useEffect,useState} from 'react';
import {ActivityIndicator,ScrollView,View} from 'react-native';
import type {ReactNode} from 'react';
import {useLocalSearchParams,useRouter} from 'expo-router';
import {marketplaceQuerySchema} from '@rantelio/contracts';
import type {MarketplaceQuery,MarketplaceResult} from '@rantelio/contracts';
import {searchMarketplace,listMarketplaceCategories,marketplaceBookingPath,marketplaceTodayQuery,cyprusDate,formatCyprusInstant} from '@rantelio/api-client';
import {useMarketplace,useUpcomingAppointment} from '@rantelio/api-client/customer-react';
import {marketplaceCopy,money} from '@rantelio/i18n';
import {eurosToCents} from '@rantelio/domain';
import {authClient} from '../lib/auth-client';
import {useAuth} from '../lib/auth-context';
import {bookingTransport} from '../lib/booking-client';
import {usePreview} from '../lib/preview-context';
import {Action,Chip,Field,Label,Notice,Page,Panel,Row} from '../components/ui';
const load=(q:MarketplaceQuery,signal:AbortSignal)=>authClient?searchMarketplace(authClient,q,signal):Promise.reject(Error('unconfigured'));
function Card({result:r,discovery}:{result:MarketplaceResult;discovery:string}){const {t,locale}=usePreview();return <Panel><Label kind="small">{r.business.categoryName[locale]}</Label><Label kind="title">{r.business.name}</Label><Rating count={r.business.reviewCount} average={r.business.averageRating}/><FavoriteButton businessId={r.business.id} returnTo={`/business/${r.business.slug}`}/><Label>{r.location.address}, {r.location.city}</Label><Label>{r.service.name} · {money(r.service.priceCents,locale)} · {r.service.durationMinutes} {t.minutes}</Label>{r.distanceMeters!==null&&r.distanceMeters!==undefined&&<Label>{(r.distanceMeters/1000).toFixed(1)} km</Label>}{r.offer&&<Label>{formatCyprusInstant(r.offer.startsAt,locale)} · {r.offer.staffPublicName}</Label>}<Action title={t.bookNow} href={marketplaceBookingPath(r,true,discovery)}/><Action title={`${t.view}: ${r.business.name}`} href={`/business/${r.business.slug}?discovery=${encodeURIComponent(discovery)}`} secondary/></Panel>;}
function Today({query}:{query:MarketplaceQuery}){const {locale,t}=usePreview();const today=cyprusDate();const q=marketplaceTodayQuery(query,today);const result=useMarketplace(load,q??{},q!==null);if(!q)return null;return <><Label kind="title">{marketplaceCopy[locale].today}</Label>{result.loading?<ActivityIndicator/>:result.error?<><Notice>{result.errorCode==='RATE_LIMITED'?marketplaceCopy[locale].rateLimited:t.catalogueError}</Notice><Action title={t.retry} onPress={result.retry}/></>:<>{result.data?.results.map(r=><Card key={r.business.id} result={r} discovery={JSON.stringify(q)}/>)}{!result.data?.results.length&&<Label>{result.data?.state==='no_businesses'?t.catalogueEmpty:marketplaceCopy[locale].noSlots}</Label>}</>}</>;}
function Upcoming(){const {access}=useAuth();const {t,locale}=usePreview();const a=useUpcomingAppointment(bookingTransport,access?.profile.id??null);return a?<Panel><Label kind="title">{t.upcoming}</Label><Label>{a.businessName} · {a.serviceName} · {formatCyprusInstant(a.startsAt,locale)}</Label><Action title={t.bookingDetails} href={`/appointment/${a.id}`}/></Panel>:null;}
type CatalogueProps={home?:boolean;initialQuery?:string;initialCategory?:string;categoryPresentation?:{header:ReactNode;empty:ReactNode;other:ReactNode}};
export function LiveCatalogue(props:CatalogueProps){const {discovery}=useLocalSearchParams<{discovery?:string}>();return <Marketplace key={discovery??'initial'} {...props}/>;}
function Marketplace({home=false,initialQuery='',initialCategory='',categoryPresentation}:CatalogueProps){
 const {t,locale,colors}=usePreview();const c=marketplaceCopy[locale];const params=useLocalSearchParams<{discovery?:string}>();const router=useRouter();const [showFilters,setShowFilters]=useState(false);
 const initiallyInvalid=()=>{try{if(params.discovery)marketplaceQuerySchema.parse(JSON.parse(params.discovery));return false;}catch{return true;}};const [blocked,setBlocked]=useState(initiallyInvalid);
 const initial=()=>{try{return marketplaceQuerySchema.parse(params.discovery?JSON.parse(params.discovery):{search:initialQuery,category:initialCategory});}catch{return marketplaceQuerySchema.parse({});}};
 const [query,setQuery]=useState(initial);const [draft,setDraft]=useState(initial);const [budget,setBudget]=useState(()=>draft.maxPriceCents===null?'':String(draft.maxPriceCents/100));const [originLatitude,setOriginLatitude]=useState(()=>draft.originLatitude===null?'':String(draft.originLatitude));const [originLongitude,setOriginLongitude]=useState(()=>draft.originLongitude===null?'':String(draft.originLongitude));const [pageHistory,setPageHistory]=useState<(string|null)[]>([]);const [invalid,setInvalid]=useState(initiallyInvalid);
 const [categories,setCategories]=useState<{slug:string;name:{en:string;el:string}}[]>([]);const [categoryError,setCategoryError]=useState(false);const [attempt,setAttempt]=useState(0);
 const result=useMarketplace(load,query,!blocked);const discovery=JSON.stringify(query);
 const update=(q:typeof query)=>setQuery(q);
 useEffect(()=>{const abort=new AbortController();if(authClient)void listMarketplaceCategories(authClient,abort.signal).then(data=>{if(!abort.signal.aborted){setCategories(data);setCategoryError(false);}},()=>{if(!abort.signal.aborted)setCategoryError(true);});return()=>abort.abort();},[attempt]);
 // Persist validated, explicitly applied public filters for reload recovery.
 // Pagination remains local so a reload restarts at the first page with the
 // same constraints; an unsubmitted or invalid draft never enters the route.
 const apply=()=>{try{const next=marketplaceQuerySchema.parse({...draft,maxPriceCents:budget===''?null:eurosToCents(budget),originLatitude:originLatitude.trim()===''?null:Number(originLatitude),originLongitude:originLongitude.trim()===''?null:Number(originLongitude),cursor:null});setPageHistory([]);update(next);setDraft(next);setInvalid(false);setBlocked(false);router.setParams({discovery:JSON.stringify(next),...(categoryPresentation?{categoryEntry:undefined}:{})});result.retry();}catch{setInvalid(true);}};
 const clear=()=>{const q=marketplaceQuerySchema.parse({});setDraft(q);update(q);setBudget('');setOriginLatitude('');setOriginLongitude('');setInvalid(false);setBlocked(false);setPageHistory([]);router.setParams({discovery:JSON.stringify(q),...(categoryPresentation?{categoryEntry:undefined}:{})});};
 const change=(key:keyof typeof draft,value:unknown)=>setDraft(d=>({...d,[key]:value,cursor:null}));
 if(categoryPresentation&&!showFilters&&!result.data?.results.length)return <ScrollView style={{flex:1,backgroundColor:colors.background}} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{flexGrow:1,padding:20,paddingBottom:48,gap:24,width:'100%',maxWidth:720,alignSelf:'center'}}>{categoryPresentation.header}
  {!authClient?<Notice>{t.catalogueUnavailable}</Notice>:blocked?<Notice>{c.invalid}</Notice>:result.loading?<View style={{flex:1,justifyContent:'center',alignItems:'center',gap:12}}><ActivityIndicator color={colors.accent}/><Label>{t.catalogueLoading}</Label></View>:result.error?<><Label accessibilityRole="alert">{result.errorCode==='RATE_LIMITED'?c.rateLimited:t.catalogueError}</Label><Action title={t.retry} onPress={result.retry}/></>:result.data?.state==='no_slots'?<View style={{flex:1,justifyContent:'center',gap:20}}><Label kind="title">{c.noSlots}</Label><Action title={t.filters} onPress={()=>setShowFilters(true)}/>{categoryPresentation.other}</View>:result.data?categoryPresentation.empty:null}
 </ScrollView>;
 return <Page title={home?t.home:t.explore} synthetic={false}>{categoryPresentation?.header}<Label kind="headline">{home?t.hero:t.catalogueTitle}</Label><Label kind="muted">{t.catalogueIntro}</Label>
 {!authClient?<Notice>{t.catalogueUnavailable}</Notice>:<>
 <Field label={t.search} placeholder={t.searchPlaceholder} value={draft.search} onChangeText={v=>change('search',v)} maxLength={100} onSubmitEditing={apply}/>
 <Field label={t.city} value={draft.city} onChangeText={v=>change('city',v)} maxLength={100}/><Label kind="muted">{c.manual}</Label>
 <Field label={c.district} value={draft.district} onChangeText={v=>change('district',v)} maxLength={100}/><Field label={c.service} value={draft.service} onChangeText={v=>change('service',v)} maxLength={100}/>
 <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}} keyboardShouldPersistTaps="handled"><Chip title={t.all} selected={!draft.category} onPress={()=>change('category','')}/>{categories.map(v=><Chip key={v.slug} title={v.name[locale]} selected={draft.category===v.slug} onPress={()=>change('category',v.slug)}/>)}</ScrollView>
 {categoryError&&<><Notice>{t.catalogueError}</Notice><Action title={t.retry} onPress={()=>setAttempt(n=>n+1)}/></>}
 <Field label={t.budget} value={budget} onChangeText={setBudget} keyboardType="decimal-pad" maxLength={12} placeholder={t.anyPrice}/>
 <Field label={c.from} value={draft.dateFrom??''} placeholder="YYYY-MM-DD" onChangeText={v=>setDraft(d=>({...d,dateFrom:v||null,dateTo:v?d.dateTo??v:null,cursor:null}))} maxLength={10}/>
 <Field label={c.to} value={draft.dateTo??''} placeholder="YYYY-MM-DD" onChangeText={v=>change('dateTo',v||null)} maxLength={10}/>
 <Row><Field label={c.timeFrom} value={draft.timeFrom} onChangeText={v=>change('timeFrom',v)} maxLength={5}/><Field label={c.timeTo} value={draft.timeTo} onChangeText={v=>change('timeTo',v)} maxLength={5}/></Row>
 <Label kind="muted">{c.range}</Label><Chip title={c.available} selected={draft.availableOnly} onPress={()=>change('availableOnly',!draft.availableOnly)}/>
 <Field label={c.latitude} value={originLatitude} onChangeText={setOriginLatitude} maxLength={20} keyboardType="numbers-and-punctuation"/><Field label={c.longitude} value={originLongitude} onChangeText={setOriginLongitude} maxLength={20} keyboardType="numbers-and-punctuation"/><Label kind="muted">{c.coordinates}</Label>
 <Label>{t.sort}</Label><Row>{(['relevance','earliest','price','distance'] as const).map(v=><Chip key={v} disabled={v==='distance'&&(!originLatitude||!originLongitude)} title={v==='price'?t.lowestPrice:c[v]} selected={draft.sort===v} onPress={()=>change('sort',v)}/>)}</Row>
 {invalid&&<Notice>{c.invalid}</Notice>}<Row><Action title={t.search} onPress={apply}/><Action title={t.reset} secondary onPress={clear}/></Row>
 {result.loading&&<><ActivityIndicator/><Label>{t.catalogueLoading}</Label></>}{result.error&&<><Label accessibilityRole="alert">{result.errorCode==='RATE_LIMITED'?marketplaceCopy[locale].rateLimited:t.catalogueError}</Label><Action title={t.retry} onPress={result.retry}/></>}
 {result.data?.results.map(r=><Card key={r.business.id} result={r} discovery={discovery}/>)}{result.data&&!result.data.results.length&&<Label>{result.data.state==='no_slots'?c.noSlots:t.catalogueEmpty}</Label>}
 <Row>{query.cursor&&<Action title={t.cataloguePrevious} secondary onPress={()=>{update({...query,cursor:pageHistory.at(-1)??null});setPageHistory(p=>p.slice(0,-1));}}/>}<>{result.data?.nextCursor&&<Action title={t.catalogueMore} secondary onPress={()=>{setPageHistory(p=>[...p,query.cursor]);update({...query,cursor:result.data!.nextCursor});}}/>}</></Row>
 {home&&!blocked&&<><Upcoming/><Today query={query}/></>}
 </>}
 </Page>;
}
