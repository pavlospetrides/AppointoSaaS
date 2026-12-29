import {mediaTunnelHeaders} from '../lib/media-origin';
import {useState} from 'react';
import {Pressable,View} from 'react-native';
import {Image} from 'expo-image';
import {Link} from 'expo-router';
import type {Href} from 'expo-router';
import {homeTokens as h} from '@rantelio/design-tokens';
import {homeCopy,money} from '@rantelio/i18n';
import {usePreview} from '../lib/preview-context';
import {Icon,Label} from './ui';
import {HomeFavorite} from '../features/home-favorite';

export type HomeBusiness={id:string;slug:string;name:string;category:string;area:string;price:number|null;rating:number|null;reviews:number;image:string|number|null;logo?:string|null;synthetic?:boolean;discovery?:string};

/** Use the existing authorized public media proxy; never substitute stock imagery for live listings. */
export function homeMediaUrl(mediaId:string):string|null{
  try{
    const base=new URL(process.env.EXPO_PUBLIC_SITE_URL??'');
    if(!['http:','https:'].includes(base.protocol)||base.username||base.password)return null;
    return `${base.origin}/api/business-media/${encodeURIComponent(mediaId)}`;
  }catch{return null;}
}
export function HomeBusinessCard({business:b,width}:{business:HomeBusiness;width?:number}){
  const {colors,t,locale,toggleFavorite,favorites}=usePreview();const c=homeCopy[locale];
  const [failed,setFailed]=useState<string|number|null>(null);
  const href=`/business/${b.slug}${b.synthetic?'?preview=synthetic':b.discovery?`?discovery=${encodeURIComponent(b.discovery)}`:''}` as Href;
  const photo=typeof b.image==='string'?{uri:b.image,headers:mediaTunnelHeaders(b.image)}:b.image;
  return <View style={{width,borderRadius:h.cardRadius,borderCurve:'continuous',backgroundColor:colors.surface,overflow:'hidden'}}>
    <Link href={href} asChild><Pressable accessibilityRole="link" accessibilityLabel={`${t.view}: ${b.name}`}>
      <View style={{aspectRatio:h.photoRatio,backgroundColor:colors.soft,alignItems:'center',justifyContent:'center',gap:h.gap}}>
        {photo&&failed!==b.image?<Image key={String(b.image)} source={photo} contentFit="cover" cachePolicy={b.synthetic?'memory-disk':'none'} recyclingKey={`${b.id}:${b.image}`} style={{width:'100%',height:'100%'}} accessibilityLabel={b.synthetic?t.illustrative:b.name} onError={()=>setFailed(b.image)}/>:<><Icon name="hair" size={32} color={colors.muted}/><Label kind="small" style={{color:colors.muted}}>{c.image}</Label></>}
      </View>
      <View style={{padding:h.inset,gap:4}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:8}}>{b.logo&&<Image source={{uri:b.logo,headers:mediaTunnelHeaders(b.logo)}} contentFit="contain" cachePolicy="none" style={{width:36,height:36}} accessibilityLabel={`${b.name} logo`}/>}<Label style={{flex:1,fontSize:h.nameSize,fontWeight:'600'}}>{b.name}</Label></View>
        <Label kind="muted">{b.category} · {b.area}</Label>
        <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:h.gap,paddingTop:4}}>
          {b.rating!==null&&b.reviews>0&&<Label kind="small" accessibilityLabel={`${b.rating.toFixed(1)} / 5, ${b.reviews}`}><Label kind="small" style={{fontWeight:'600'}}>★ {b.rating.toFixed(1)}</Label> ({b.reviews})</Label>}
          {b.price!==null&&<Label kind="small">{c.price} <Label style={{fontWeight:'600'}}>{money(b.price,locale)}</Label></Label>}
        </View>
        {b.synthetic&&<Label kind="small" style={{color:colors.muted}}>{t.synthetic}</Label>}
      </View>
    </Pressable></Link>
    <View style={{position:'absolute',top:h.gap,right:h.gap}}>
      {b.synthetic?<Pressable accessibilityRole="button" accessibilityLabel={`${favorites.includes(b.id)?t.unsave:t.save}: ${b.name}`} accessibilityState={{selected:favorites.includes(b.id)}} onPress={()=>toggleFavorite(b.id)} style={{width:48,height:48,borderRadius:24,backgroundColor:colors.surface,alignItems:'center',justifyContent:'center'}}><Icon name="heart" color={favorites.includes(b.id)?colors.accent:colors.text}/></Pressable>:<HomeFavorite businessId={b.id} name={b.name} returnTo={href}/>}
    </View>
  </View>;
}
