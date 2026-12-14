import {useCallback,useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,AppState} from 'react-native';
import {Redirect,useFocusEffect,useLocalSearchParams} from 'expo-router';
import {getBusinessSetupPreferences,saveBusinessSetupPreferences} from '@rantelio/api-client';
import {ownerBusinessSchema,cardStyleSchema} from '@rantelio/contracts';
import type {BusinessSetupPreferences,OwnerBusiness,CardStyle} from '@rantelio/contracts';
import {Action,Label,Notice,Page} from '../components/ui';
import {usePreview} from '../lib/preview-context';
import {useAuth} from '../lib/auth-context';
import {authClient} from '../lib/auth-client';
import BusinessCardDOM from '../components/business-card-dom';
import {businessWebUrl} from './business-onboarding-model';
export function BusinessCardScreen(){
 const {businessId}=useLocalSearchParams<{businessId:string}>(),{access,loading}=useAuth(),{locale}=usePreview(),actor=access?.profile.id,current=useRef(`${actor}:${businessId}`),generation=useRef(0),focused=useRef(false),[saved,setSaved]=useState<{business:OwnerBusiness;preferences:BusinessSetupPreferences;logo?:string}|null>(null),[error,setError]=useState(false),[active,setActive]=useState(false),[reduced,setReduced]=useState(false),[foreground,setForeground]=useState(AppState.currentState==='active');
 useEffect(()=>{current.current=`${actor}:${businessId}`;generation.current++;},[actor,businessId]);
 useEffect(()=>{let mounted=true;void AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(mounted)setReduced(value);});const motion=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced),state=AppState.addEventListener('change',value=>setForeground(value==='active'));return()=>{mounted=false;motion.remove();state.remove();};},[]);
 const load=useCallback(async()=>{if(!authClient||!actor||!businessId)return;const key=`${actor}:${businessId}`,request=++generation.current;const client=authClient,[profile,preferences]=await Promise.all([client.rpc('get_owner_business',{business:businessId}),getBusinessSetupPreferences(client,businessId)]);if(profile.error)throw Error('UNAVAILABLE');const business=ownerBusinessSchema.parse(profile.data);let logo:string|undefined;const image=business.media.find(m=>m.kind==='logo'),url=image?businessWebUrl(`/api/business-media/${image.id}`):null;
  if(url){const session=await client.auth.getSession();if(session.data.session){try{const result=await fetch(url,{headers:{Authorization:`Bearer ${session.data.session.access_token}`},signal:AbortSignal.timeout(10000)});if(result.ok){const blob=await result.blob();if(blob.size<=5242880&&['image/png','image/jpeg','image/webp'].includes(blob.type))logo=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(blob);});}}catch{/* Initials remain a valid logo fallback. */}}}
  if(current.current===key&&request===generation.current&&focused.current){setSaved({business,preferences,logo});setError(false);}
 },[actor,businessId]);
 useFocusEffect(useCallback(()=>{let live=true;focused.current=true;setActive(true);void load().catch(()=>{if(live)setError(true);});return()=>{live=false;focused.current=false;generation.current++;setActive(false);};},[load]));
 const save=async(style:CardStyle)=>{if(!authClient||!actor||current.current!==`${actor}:${businessId}`||!focused.current)return false;const preferences=await saveBusinessSetupPreferences(authClient,businessId,actor,{cardStyle:cardStyleSchema.parse(style)});if(current.current!==`${actor}:${businessId}`||!focused.current)return false;setSaved(value=>value?.business.id===businessId?{...value,preferences}:value);return true;};
 if(loading)return <Page title="My Rantelio Card" synthetic={false}><Label>{locale==='el'?'Φόρτωση…':'Loading…'}</Label></Page>;
 if(!access)return <Redirect href="/login"/>;
 if(!access.memberships.some(m=>m.businessId===businessId&&m.role==='owner'))return <Page title="My Rantelio Card" synthetic={false}><Notice>{locale==='el'?'Απαιτείται πρόσβαση ιδιοκτήτη.':'Owner access is required.'}</Notice></Page>;
 const b=saved?.business.id===businessId?saved.business:null;
 return <Page title="My Rantelio Card" synthetic={false}><Action title={locale==='el'?'Η επιχείρησή μου':'My business'} href="/business-hub" secondary/>{error?<><Notice>{locale==='el'?'Η κάρτα δεν είναι διαθέσιμη αυτή τη στιγμή.':'Your card is temporarily unavailable.'}</Notice><Action title={locale==='el'?'Δοκιμάστε ξανά':'Retry'} onPress={()=>void load().catch(()=>setError(true))}/></>:b&&saved?<BusinessCardDOM key={`${actor}:${businessId}`} identity={{name:b.name,category:b.categoryName[locale],city:b.location?.city??'',address:b.location?.address??'',logo:saved.logo,publicUrl:b.status==='published'?businessWebUrl(`/book/${b.slug}`)??undefined:undefined}} style={saved.preferences.cardStyle} locale={locale} active={active&&foreground&&!reduced} onSave={save} dom={{useExpoDOMWebView:false,scrollEnabled:false,matchContents:true,javaScriptCanOpenWindowsAutomatically:false,setSupportMultipleWindows:false}}/>:<Label>{locale==='el'?'Φόρτωση…':'Loading…'}</Label>}</Page>;
}
