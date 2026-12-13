import {useCallback} from 'react';
import {ActivityIndicator,Pressable,ScrollView,View} from 'react-native';
import {Link,useLocalSearchParams,useRouter} from 'expo-router';
import type {Href} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {createDraft,providers} from '@rantelio/preview';
import {profileCopy,money} from '@rantelio/i18n';
import {profileTokens as p} from '@rantelio/design-tokens';
import {usePreview} from '../lib/preview-context';
import {Action,Icon,Label} from '../components/ui';
import {ServiceSheetFrame} from '../components/service-sheet-frame';
import {useProfileBusiness,profileModel,syntheticProfile} from './profile-data';
import {profileBookingPath,profileReturnPath} from './profile-model';

export function ServiceDetailsScreen({slug,synthetic=false}:{slug:string;synthetic?:boolean}){
  const {locale,t,colors,setDraft}=usePreview();const c=profileCopy[locale];const router=useRouter();const insets=useSafeAreaInsets();
  const params=useLocalSearchParams<{serviceId?:string;locationId?:string;discovery?:string}>();
  const live=useProfileBusiness(slug,synthetic);const provider=synthetic?providers.find(p=>p.id===slug):null;
  const business=synthetic?syntheticProfile(slug,locale,provider?t[provider.category]:''):live.business?profileModel(live.business):null;
  const service=business?.services.find(s=>s.id===params.serviceId);
  const profileHref=String(profileReturnPath(business??{slug},{...params,synthetic}));
  const dismiss=useCallback(()=>router.dismissTo(profileHref as Href),[router,profileHref]);
  const href=business&&service?profileBookingPath(business,{serviceId:service.id,locationId:params.locationId,discovery:params.discovery,synthetic}) as Href|null:null;
  return <ServiceSheetFrame onDismiss={dismiss}>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:p.gap,paddingHorizontal:p.inset,paddingTop:p.gap}}><Label accessibilityRole="header" style={{fontWeight:'600'}}>{c.details}</Label><Pressable accessibilityRole="button" accessibilityLabel={c.close} onPress={dismiss} style={{width:48,height:48,alignItems:'center',justifyContent:'center'}}><Icon name="close"/></Pressable></View>
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{padding:p.inset,paddingBottom:p.section+insets.bottom,gap:p.section}}>
      {synthetic&&<Label kind="small" style={{color:colors.muted}}>{c.demo}</Label>}
      {!synthetic&&live.loading&&!business?<><ActivityIndicator color={colors.accent}/><Label>{t.catalogueLoading}</Label></>:live.error?<><Label accessibilityRole="alert">{t.catalogueError}</Label><Action title={t.retry} onPress={live.retry}/></>:business&&service?<>
        <View style={{gap:p.gap}}><Label kind="muted">{business.name}</Label><Label accessibilityRole="header" style={{fontSize:p.heroSize,fontWeight:'600'}}>{service.name}</Label><View style={{flexDirection:'row',alignItems:'center',gap:p.gap}}><Label style={{fontSize:p.titleSize,fontWeight:'600'}}>{money(service.priceCents,locale)}</Label><Icon name="clock" size={16} color={colors.muted}/><Label kind="muted">{service.durationMinutes} {t.minutes}</Label></View></View>
        {!!service.description&&<View style={{gap:p.gap}}><Label style={{fontWeight:'600'}}>{c.description}</Label><Label selectable>{service.description}</Label></View>}
        <Label kind="muted">{href?c.availability:c.unavailable}</Label>
        {href&&<Link href={href} replace asChild><Pressable accessibilityRole="link" accessibilityLabel={c.continue} onPress={()=>{if(synthetic)setDraft({...createDraft(slug),serviceId:service.id});}} style={{minHeight:52,backgroundColor:colors.accent,borderRadius:p.smallRadius,padding:p.gap,alignItems:'center',justifyContent:'center'}}><Label style={{color:colors.onAccent,fontWeight:'600'}}>{c.continue}</Label></Pressable></Link>}
      </>:<Label>{c.unavailable}</Label>}
    </ScrollView>
  </ServiceSheetFrame>;
}
