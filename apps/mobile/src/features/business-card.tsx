import {notifySuccess} from '@rantelio/api-client/feedback';
import {useCallback,useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,AppState,View} from 'react-native';
import {Redirect,useFocusEffect,useLocalSearchParams} from 'expo-router';
import {getBusinessSetupPreferences,saveBusinessSetupPreferences} from '@rantelio/api-client';
import {ownerBusinessSchema,cardStyleSchema} from '@rantelio/contracts';
import type {CardStyle} from '@rantelio/contracts';
import {Action,Label,Notice,Page} from '../components/ui';
import {usePreview} from '../lib/preview-context';
import {useAuth} from '../lib/auth-context';
import {authClient} from '../lib/auth-client';
import BusinessCardDOM from '../components/business-card-dom';
import {cacheBusinessCard,forgetBusinessCard,getCachedBusinessCard} from '../lib/business-card-cache';
import type {CachedBusinessCard} from '../lib/business-card-cache';
import {businessWebUrl} from './business-onboarding-model';

export function BusinessCardScreen(){
 const {businessId}=useLocalSearchParams<{businessId:string}>(),{access,loading}=useAuth(),{locale,theme,colors}=usePreview(),actor=access?.profile.id;
 const authorized=Boolean(access?.memberships.some(m=>m.businessId===businessId&&m.role==='owner'));
 const scope=`${actor}:${businessId}`,current=useRef(scope),generation=useRef(0),focused=useRef(false),logoRequest=useRef<AbortController|null>(null),imageCleanup=useRef<()=>void>(()=>{});
 const [saved,setSaved]=useState<CachedBusinessCard|null>(()=>actor&&authorized?getCachedBusinessCard(actor,businessId):null),[error,setError]=useState(false),[active,setActive]=useState(false),[reduced,setReduced]=useState(false),[foreground,setForeground]=useState(AppState.currentState==='active'),[domReady,setDomReady]=useState('');
 const started=useRef(0),measurements=useRef<Record<string,number>>({}),[timings,setTimings]=useState('');
 const measure=useCallback(async(stage:string)=>{const ms=Math.round(performance.now()-started.current);measurements.current[stage]=ms;performance.mark?.(`rantelio-card:${stage}`);if(__DEV__){setTimings(Object.entries(measurements.current).map(([name,value])=>`${name} ${value}ms`).join(' · '));console.info('[business-card timing]',stage,ms);}},[]);
 useEffect(()=>{started.current=performance.now();},[]);
 useEffect(()=>{current.current=scope;generation.current++;},[scope]);
 useEffect(()=>{if(!loading&&actor)void measure('auth-ready');},[loading,actor,measure]);
 useEffect(()=>{let mounted=true;void AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(mounted)setReduced(value);});const motion=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced),state=AppState.addEventListener('change',value=>setForeground(value==='active'));return()=>{mounted=false;motion.remove();state.remove();};},[]);
 const load=useCallback(async()=>{
  if(!authClient||!actor||!businessId||!authorized)return;
  imageCleanup.current();logoRequest.current?.abort();const controller=new AbortController();logoRequest.current=controller;
  const key=`${actor}:${businessId}`,request=++generation.current,client=authClient;
  const valid=()=>current.current===key&&request===generation.current&&focused.current&&!controller.signal.aborted;
  try{
   const [profile,preferences]=await Promise.all([client.rpc('get_owner_business',{business:businessId}).then(result=>{if(valid())void measure('metadata');return result;}),getBusinessSetupPreferences(client,businessId).then(result=>{if(valid())void measure('preferences');return result;})]);
   if(profile.error)throw Error('UNAVAILABLE');const business=ownerBusinessSchema.parse(profile.data);
   if(!valid())return;
   const entry:CachedBusinessCard={actor,business,preferences,at:Date.now()};
   const old=getCachedBusinessCard(actor,businessId);if(old?.business.media.find(m=>m.kind==='logo')?.id===business.media.find(m=>m.kind==='logo')?.id)entry.logo=old?.logo;
   cacheBusinessCard(entry);setSaved(entry);setError(false);void measure('native-preview');
   const image=business.media.find(m=>m.kind==='logo'),url=image?businessWebUrl(`/api/business-media/${image.id}`):null;
   if(!url||entry.logo)return;
   // Optional image work never delays metadata, saved colors, initials or DOM initialization.
   void (async()=>{
    let reader:FileReader|undefined;const timer=setTimeout(()=>{controller.abort();reader?.abort();},8000);imageCleanup.current=()=>{clearTimeout(timer);controller.abort();reader?.abort();};
    try{
     const session=await client.auth.getSession();if(!valid()||session.data.session?.user.id!==actor)return;
     void measure('logo-session');
     const response=await fetch(url,{headers:{Authorization:`Bearer ${session.data.session.access_token}`},signal:controller.signal});if(!response.ok||!valid())return;
     const blob=await response.blob();if(!valid()||blob.size>5242880||!['image/png','image/jpeg','image/webp'].includes(blob.type))return;
     void measure('logo-download');
     const logo=await new Promise<string>((resolve,reject)=>{reader=new FileReader();reader.onload=()=>resolve(String(reader!.result));reader.onerror=reject;reader.onabort=reject;reader.readAsDataURL(blob);});
     if(valid()){const updated={...(getCachedBusinessCard(actor,businessId)??entry),logo};cacheBusinessCard(updated);setSaved(updated);void measure('logo-converted');}
    }catch{/* Initials remain usable on timeout, offline and unsupported optional images. */}finally{clearTimeout(timer);}
   })();
  }catch(failure){if(valid()){forgetBusinessCard(actor,businessId);setSaved(null);setError(true);}throw failure;}
 },[actor,businessId,authorized,measure]);
 useFocusEffect(useCallback(()=>{focused.current=true;setActive(true);started.current=performance.now();measurements.current={};const warm=actor&&authorized?getCachedBusinessCard(actor,businessId):null;if(warm){setSaved(warm);void measure('warm-preview');}void load().catch(()=>{});return()=>{focused.current=false;generation.current++;logoRequest.current?.abort();imageCleanup.current();setActive(false);};},[load,actor,businessId,authorized,measure]));
 const onStage=useCallback(async(stage:string)=>{if(current.current!==scope)return;if(stage==='first-frame')setDomReady(scope);if(focused.current)await measure(stage);},[scope,measure]);
 const save=async(style:CardStyle)=>{if(!authClient||!actor||current.current!==scope||!focused.current||loading)return false;const preferences=await saveBusinessSetupPreferences(authClient,businessId,actor,{cardStyle:cardStyleSchema.parse(style)});if(current.current!==scope||!focused.current)return false;const prior=getCachedBusinessCard(actor,businessId);if(!prior)return false;const next={...prior,preferences,at:Date.now()};cacheBusinessCard(next);setSaved(next);notifySuccess('changesSaved',{actor});return true;};
 if(loading&&!access)return <Page title="My Rantelio Card" synthetic={false}><Label>{locale==='el'?'Φόρτωση…':'Loading…'}</Label></Page>;
 if(!access)return <Redirect href="/login"/>;
 if(!authorized)return <Page title="My Rantelio Card" synthetic={false}><Notice>{locale==='el'?'Απαιτείται πρόσβαση ιδιοκτήτη.':'Owner access is required.'}</Notice></Page>;
 const card=saved&&saved.actor===actor&&saved.business.id===businessId?saved:null,b=card?.business;
 return <Page title="My Rantelio Card" synthetic={false}><Action title={locale==='el'?'Η επιχείρησή μου':'My business'} href="/business-hub" secondary/>{error?<><Notice>{locale==='el'?'Η κάρτα δεν είναι διαθέσιμη αυτή τη στιγμή.':'Your card is temporarily unavailable.'}</Notice><Action title={locale==='el'?'Δοκιμάστε ξανά':'Retry'} onPress={()=>void load().catch(()=>{})}/></>:b&&card?<View style={{minHeight:430}}>{domReady!==scope&&<View pointerEvents="none" style={{position:'absolute',top:20,left:'15%',width:'70%',zIndex:1,padding:24,borderRadius:18,backgroundColor:card.preferences.cardStyle.background}}><Label style={{color:card.preferences.cardStyle.text}}>{b.name.split(/\s+/).slice(0,2).map(s=>s[0]).join('')}</Label><Label kind="title" style={{color:card.preferences.cardStyle.text}}>{b.name}</Label><Label style={{color:card.preferences.cardStyle.text}}>{b.location?.city}</Label></View>}<BusinessCardDOM key={scope} identity={{name:b.name,category:b.categoryName[locale],city:b.location?.city??'',address:b.location?.address??'',logo:card.logo,publicUrl:b.status==='published'?businessWebUrl(`/book/${b.slug}`)??undefined:undefined}} style={card.preferences.cardStyle} appTheme={{mode:theme,colors}} locale={locale} active={active&&foreground&&!reduced} available={!loading} onSave={save} onStage={onStage} dom={{useExpoDOMWebView:false,scrollEnabled:false,matchContents:true,style:{backgroundColor:colors.background},containerStyle:{backgroundColor:colors.background},onLoad:()=>void measure('webview-loaded'),javaScriptCanOpenWindowsAutomatically:false,setSupportMultipleWindows:false}}/></View>:<Label>{locale==='el'?'Φόρτωση…':'Loading…'}</Label>}{__DEV__&&<Label kind="small">Card timing: {timings}</Label>}</Page>;
}
