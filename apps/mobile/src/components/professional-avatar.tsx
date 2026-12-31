import {useEffect,useState} from 'react';
import {AppState,View} from 'react-native';
import {Image} from 'expo-image';
import type {OwnerBusiness,PublicBusiness} from '@rantelio/contracts';
import {Label} from './ui';
import {usePreview} from '../lib/preview-context';
import {businessWebUrl} from '../features/business-onboarding-model';
import {resolveMediaOrigin,mediaTunnelHeaders} from '../lib/media-origin';
import {authClient} from '../lib/auth-client';
import {subscribeNotifications} from '@rantelio/api-client/feedback';
type Props={business?:Pick<OwnerBusiness|PublicBusiness,'media'>&{id?:string;slug?:string};businessId?:string;businessSlug?:string;staffId:string;name:string;size?:number;authenticated?:boolean};
export function ProfessionalAvatar({business,businessId,businessSlug,staffId,name,size=44,authenticated=false}:Props){
 const {colors}=usePreview(),[revision,setRevision]=useState(0),[source,setSource]=useState<{key:string;uri:string;headers?:Record<string,string>}|null>(null),[failed,setFailed]=useState<string|null>(null);
 const id=businessId??business?.id,candidate=business?.media.find(m=>m.kind==='professional'&&m.staffId===staffId),media=authenticated?candidate:undefined;
 const slug=businessSlug??business?.slug;
 const path=media?`/api/business-media/${media.id}`:id?`/api/business-media/professional/${id}/${staffId}${slug?`?slug=${encodeURIComponent(slug)}`:''}`:null;
 const key=JSON.stringify([path,candidate?.id,authenticated,revision]);
 useEffect(()=>{const listener=AppState.addEventListener('change',state=>{if(state==='active')setRevision(v=>v+1);}),unsubscribe=subscribeNotifications(event=>{if(event.kind==='success'&&['photoSaved','photoRemoved','photoRecovered'].includes(event.code))setRevision(v=>v+1);});return()=>{listener.remove();unsubscribe();};},[]);
 useEffect(()=>{
  let alive=true,timer:ReturnType<typeof setTimeout>|undefined;
  const load=async()=>{
   if(!path)return;
   const origin=await resolveMediaOrigin();
   const uri=origin?`${origin}${path}`:businessWebUrl(path);if(!uri)return;
   let headers:Record<string,string>|undefined=mediaTunnelHeaders(uri);
   if(authenticated){const result=await authClient?.auth.getSession();if(!result?.data.session)return;headers={...headers,Authorization:`Bearer ${result.data.session.access_token}`};}
   if(alive)setSource({key,uri,headers});
  };
  void Promise.race([load(),new Promise<never>((_,reject)=>{timer=setTimeout(()=>{alive=false;reject(Error('AVATAR_UNAVAILABLE'));},10000);})]).catch(()=>{}).finally(()=>clearTimeout(timer));
  const auth=authenticated?authClient?.auth?.onAuthStateChange?.(event=>{if(alive&&event!=='INITIAL_SESSION'){setSource(null);setRevision(v=>v+1);}}):undefined;
  return()=>{alive=false;clearTimeout(timer);auth?.data.subscription.unsubscribe();};
 },[key,path,media,authenticated]);
 const visible=source?.key===key&&failed!==key;
 return <View style={{width:size,height:size,borderRadius:size/2,backgroundColor:colors.soft,alignItems:'center',justifyContent:'center',overflow:'hidden'}}>{visible?<Image key={key} recyclingKey={key} source={{uri:source.uri,headers:source.headers}} contentFit="cover" cachePolicy="none" style={{width:size,height:size}} accessibilityLabel={name} onError={()=>setFailed(key)}/>:<Label accessibilityLabel={name} style={{color:colors.accent,fontWeight:'700'}}>{name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('')}</Label>}</View>;
}
