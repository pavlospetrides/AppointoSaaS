import {useEffect,useState} from 'react';
import {View} from 'react-native';
import {Image} from 'expo-image';
import type {OwnerBusiness,PublicBusiness} from '@rantelio/contracts';
import {Label} from './ui';
import {usePreview} from '../lib/preview-context';
import {businessWebUrl} from '../features/business-onboarding-model';
import {authClient} from '../lib/auth-client';
export function ProfessionalAvatar({business,staffId,name,size=44,authenticated=false}:{business:Pick<OwnerBusiness|PublicBusiness,'media'>;staffId:string;name:string;size?:number;authenticated?:boolean}){
 const [headers,setHeaders]=useState<Record<string,string>|undefined>();
 useEffect(()=>{let mounted=true;if(authenticated)void authClient?.auth.getSession().then(result=>{if(mounted&&result.data.session)setHeaders({Authorization:`Bearer ${result.data.session.access_token}`});});return()=>{mounted=false;};},[authenticated]);
 const {colors}=usePreview(),[failed,setFailed]=useState<string|null>(null),media=business.media.find(m=>m.kind==='professional'&&m.staffId===staffId),url=media&&businessWebUrl(`/api/business-media/${media.id}`);
 return <View style={{width:size,height:size,borderRadius:size/2,backgroundColor:colors.soft,alignItems:'center',justifyContent:'center',overflow:'hidden'}}>{url&&(!authenticated||headers)&&failed!==media?.id?<Image source={{uri:url,headers}} contentFit="cover" cachePolicy="none" style={{width:size,height:size}} accessibilityLabel={name} onError={()=>setFailed(media!.id)}/>:<Label style={{color:colors.accent,fontWeight:'700'}}>{name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('')}</Label>}</View>;
}
