import {useState} from 'react';
import {Pressable,View} from 'react-native';
import {Image} from 'expo-image';
import {Link,type Href} from 'expo-router';
import type {MarketplaceResult} from '@rantelio/contracts';
import {marketplaceBookingPath,formatCyprusInstant} from '@rantelio/api-client';
import {exploreCopy,money} from '@rantelio/i18n';
import {exploreTokens as e,tokens} from '@rantelio/design-tokens';
import {usePreview} from '../lib/preview-context';
import {HomeFavorite} from '../features/home-favorite';
import {homeMediaUrl} from './home-card';
import {Icon,Label} from './ui';

export function ExploreCard({result:r,discovery}:{result:MarketplaceResult;discovery:string}){
 const {colors,t,locale}=usePreview();const c=exploreCopy[locale];const [failed,setFailed]=useState<string|null>(null);
 const cover=r.business.media.find(m=>m.kind==='cover'),logo=r.business.media.find(m=>m.kind==='logo');const logoUrl=logo?homeMediaUrl(logo.id):null;const image=cover?homeMediaUrl(cover.id):null;
 const profile=`/business/${r.business.slug}?discovery=${encodeURIComponent(discovery)}` as Href;
 const booking=marketplaceBookingPath(r,true,discovery) as Href;
 return <View testID={`explore-result-${r.business.id}`} style={{backgroundColor:colors.surface,borderRadius:e.radius,overflow:'hidden'}}>
  <Link href={profile} asChild><Pressable accessibilityRole="link" accessibilityLabel={`${t.view}: ${r.business.name}`}>
   <View style={{aspectRatio:e.photoRatio,backgroundColor:colors.soft,alignItems:'center',justifyContent:'center',gap:e.gap}}>{image&&failed!==image?<Image source={{uri:image}} contentFit="cover" cachePolicy="none" recyclingKey={`${r.business.id}:${cover?.id}`} style={{width:'100%',height:'100%'}} accessibilityLabel={r.business.name} onError={()=>setFailed(image)}/>:<><Icon name="services" size={36} color={colors.muted}/><Label kind="small" style={{color:colors.muted}}>{c.photo}</Label></>}</View>
   <View style={{padding:e.inset,paddingRight:64,gap:5}}><View style={{flexDirection:'row',alignItems:'center',gap:8}}>{logoUrl&&<Image source={{uri:logoUrl}} contentFit="contain" cachePolicy="none" style={{width:36,height:36}} accessibilityLabel={`${r.business.name} logo`}/>}<Label style={{flex:1,fontWeight:'600',fontSize:e.nameSize}}>{r.business.name}</Label></View><Label kind="muted">{r.business.categoryName[locale]} · {r.location.city}{r.location.district&&r.location.district!==r.location.city?` · ${r.location.district}`:''}</Label>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:e.gap}}>{r.business.averageRating!==null&&r.business.reviewCount>0&&<Label kind="small">★ {r.business.averageRating.toFixed(1)} ({r.business.reviewCount})</Label>}{r.business.verificationState==='verified'&&<Label kind="small">✓ {c.verified}</Label>}{r.distanceMeters!==null&&<Label kind="small">{(r.distanceMeters/1000).toFixed(1)} km</Label>}</View>
   </View>
  </Pressable></Link>
  <View style={{position:'absolute',right:8,top:8}}><HomeFavorite businessId={r.business.id} name={r.business.name} returnTo={profile}/></View>
  <View style={{marginHorizontal:e.inset,borderTopWidth:1,borderColor:colors.border,paddingVertical:e.inset,gap:e.gap}}>
   <View style={{flexDirection:'row',justifyContent:'space-between',gap:e.gap}}><View style={{flex:1,gap:4}}><Label style={{fontWeight:'500'}}>{r.service.name}</Label><Label kind="muted">{r.service.durationMinutes} {t.minutes}</Label></View><Label style={{fontWeight:'600'}}>{money(r.service.priceCents,locale)}</Label></View>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap'}}>{r.offer&&<View style={{flexDirection:'row',alignItems:'center',gap:6,flexShrink:1}}><Icon name="clock" size={14} color={colors.accent}/><Label kind="small" style={{color:colors.accent}}>{formatCyprusInstant(r.offer.startsAt,locale)}</Label></View>}
    <Link href={booking} asChild><Pressable accessibilityRole="link" style={{minHeight:tokens.touch,paddingHorizontal:r.offer?16:0,justifyContent:'center',backgroundColor:r.offer?colors.accent:'transparent',borderRadius:e.controlRadius}}><Label style={{fontWeight:'600',fontSize:14,color:r.offer?colors.onAccent:colors.accent}}>{r.offer?c.bookNow:c.availability}</Label></Pressable></Link>
   </View>
  </View>
 </View>;
}
