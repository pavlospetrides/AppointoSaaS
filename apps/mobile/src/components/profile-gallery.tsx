import {mediaTunnelHeaders} from '../lib/media-origin';
import {useState} from 'react';
import {ScrollView,View,useWindowDimensions} from 'react-native';
import {Image} from 'expo-image';
import {profileTokens as p} from '@rantelio/design-tokens';
import {profileCopy} from '@rantelio/i18n';
import {usePreview} from '../lib/preview-context';
import {Icon,Label} from './ui';

function Photo({source,width,synthetic,name}:{source:string|number;width:number;synthetic:boolean;name:string}){
  const {colors,locale,t}=usePreview();const [failed,setFailed]=useState(false);
  return <View style={{width,aspectRatio:p.photoRatio,backgroundColor:colors.soft,alignItems:'center',justifyContent:'center',gap:p.gap}}>
    {failed?<><Icon name="services" size={32} color={colors.muted}/><Label kind="muted">{profileCopy[locale].photo}</Label></>:<Image source={typeof source==='string'?{uri:source,headers:mediaTunnelHeaders(source)}:source} contentFit="cover" cachePolicy={synthetic?'memory-disk':'none'} accessibilityLabel={synthetic?t.illustrative:name} style={{width:'100%',height:'100%'}} onError={()=>setFailed(true)}/>}
  </View>;
}
export function ProfileGallery({images,synthetic,name}:{images:(string|number)[];synthetic:boolean;name:string}){
  const {width}=useWindowDimensions();const {colors,locale}=usePreview();const c=profileCopy[locale];
  const photoWidth=Math.min(width,p.maxWidth);const [index,setIndex]=useState(0);
  if(!images.length)return <View style={{width:'100%',aspectRatio:p.photoRatio,backgroundColor:colors.soft,alignItems:'center',justifyContent:'center',gap:p.gap}}><Icon name="services" color={colors.muted} size={32}/><Label kind="muted">{c.photo}</Label></View>;
  return <View><ScrollView horizontal pagingEnabled directionalLockEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={e=>setIndex(Math.max(0,Math.min(images.length-1,Math.round(e.nativeEvent.contentOffset.x/photoWidth))))} accessibilityLabel={name}>{images.map((source,i)=><Photo key={`${source}:${i}`} source={source} width={photoWidth} synthetic={synthetic} name={name}/>)}</ScrollView>{images.length>1&&<View accessible accessibilityLabel={`${c.photoCount} ${index+1} / ${images.length}`} style={{position:'absolute',bottom:p.gap,right:p.inset,backgroundColor:colors.surface,paddingHorizontal:p.gap,paddingVertical:4,borderRadius:p.smallRadius}}><Label kind="small">{index+1} / {images.length}</Label></View>}</View>;
}
