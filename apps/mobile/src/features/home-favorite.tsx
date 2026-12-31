import {notifySuccess} from '@rantelio/api-client/feedback';
import {useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Pressable,View} from 'react-native';
import {Link} from 'expo-router';
import type {Href} from 'expo-router';
import {useAccountResource} from '@rantelio/api-client/customer-react';
import {invalidateAccount} from '@rantelio/api-client';
import {accountCopy} from '@rantelio/i18n';
import {useAuth} from '../lib/auth-context';
import {usePreview} from '../lib/preview-context';
import {accountTransport} from '../lib/account-client';
import {Icon,Label} from '../components/ui';

export function HomeFavorite({businessId,name,returnTo}:{businessId:string;name:string;returnTo:Href}){
  const {access,loading}=useAuth();const actor=loading?null:access?.profile.id??null;
  // An actor switch unmounts pending local state and prevents private status leakage.
  return <Favorite key={`${actor}:${businessId}`} actor={actor} authLoading={loading} businessId={businessId} name={name} returnTo={returnTo}/>;
}
function Favorite({actor,authLoading,businessId,name,returnTo}:{actor:string|null;authLoading:boolean;businessId:string;name:string;returnTo:Href}){
  const {colors,locale}=usePreview();const c=accountCopy[locale];
  const state=useAccountResource(accountTransport,actor?{operation:'favoriteStatus',expectedActorId:actor,businessId}:null);
  const [busy,setBusy]=useState(false);const [error,setError]=useState(false);const pending=useRef(false);const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  const style={width:48,height:48,borderRadius:24,backgroundColor:colors.surface,alignItems:'center' as const,justifyContent:'center' as const};
  const label=`${state.data?.saved?c.remove:c.save}: ${name}`;
  if(authLoading)return <View accessibilityLabel={c.loading} accessibilityRole="progressbar" style={style}><ActivityIndicator color={colors.accent}/></View>;
  if(!actor)return <Link href={`/login?next=${encodeURIComponent(String(returnTo))}`} asChild><Pressable accessibilityRole="link" accessibilityLabel={label} style={style}><Icon name="heart"/></Pressable></Link>;
  const toggle=async()=>{
    if(pending.current)return;
    if(state.error){state.retry();return;}
    if(!state.data)return;
    pending.current=true;setBusy(true);setError(false);
    try{await accountTransport({operation:'favorite',expectedActorId:actor,businessId,saved:!state.data.saved});invalidateAccount();notifySuccess('favoriteSaved',{actor});}
    catch{if(mounted.current)setError(true);}
    finally{pending.current=false;if(mounted.current)setBusy(false);}
  };
  return <View style={{alignItems:'flex-end',maxWidth:220}}><Pressable accessibilityRole="button" accessibilityLabel={error||state.error?`${c.retry}: ${label}`:label} accessibilityState={{selected:!!state.data?.saved,disabled:busy||state.loading,busy}} disabled={busy||state.loading} onPress={()=>void toggle()} style={style}>{busy||state.loading?<ActivityIndicator color={colors.accent}/>:<Icon name="heart" color={state.data?.saved?colors.accent:colors.text}/>}</Pressable>{(error||state.error)&&<View style={{backgroundColor:colors.surface,borderRadius:8,padding:8}}><Label kind="small" accessibilityRole="alert">{c.error}</Label></View>}</View>;
}
