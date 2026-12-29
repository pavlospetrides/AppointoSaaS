import {mediaTunnelHeaders} from '../lib/media-origin';
import {Image} from 'expo-image';
import {homeMediaUrl} from '../components/home-card';
import {ProfessionalAvatar} from '../components/professional-avatar';
import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {AccessibilityInfo,ActivityIndicator,Linking,Pressable,RefreshControl,ScrollView,Share,View} from 'react-native';
import type {ComponentRef} from 'react';
import type {NativeScrollEvent,NativeSyntheticEvent} from 'react-native';
import {Link,useLocalSearchParams,useRouter} from 'expo-router';
import type {Href} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {canonicalBookingUrl} from '@rantelio/api-client';
import {profileTokens as p,tokens} from '@rantelio/design-tokens';
import {profileCopy,money} from '@rantelio/i18n';
import {createDraft,providers} from '@rantelio/preview';
import {usePreview} from '../lib/preview-context';
import {authClient} from '../lib/auth-client';
import {Action,Icon,Label} from '../components/ui';
import {ProfileGallery} from '../components/profile-gallery';
import {HomeFavorite} from './home-favorite';
import {useProfileBusiness,useProfileDetails,profileModel,syntheticProfile} from './profile-data';
import type {ProfileModel} from './profile-data';
import {eligibleProfileServices,profileBookingPath,profileServicePath,profileReturnPath,validatedDiscovery} from './profile-model';
import {ProfileReviews} from './profile-reviews';
import {ProfileAbout} from './profile-about';

const subscribeHydration=()=>()=>{};
const clientHydrated=()=>true;const serverHydrated=()=>false;
type Section='services'|'team'|'reviews'|'about';
const box={paddingHorizontal:p.inset,paddingVertical:p.section,gap:p.gap};
export function BusinessProfileScreen({slug,synthetic=false}:{slug:string;synthetic?:boolean}){
  const {locale,t}=usePreview();const live=useProfileBusiness(slug,synthetic);
  const provider=synthetic?providers.find(p=>p.id===slug):null;
  const business=synthetic?syntheticProfile(slug,locale,provider?t[provider.category]:''):live.business?profileModel(live.business):null;
  const details=useProfileDetails(!synthetic&&live.business?live.business:null);
  if(!business)return <ProfileState loading={!synthetic&&!!authClient&&live.loading} message={live.error?t.catalogueError:synthetic?t.notFoundBody:!authClient?t.catalogueUnavailable:t.catalogueNotFound} retry={live.error?live.retry:undefined}/>;
  return <ProfileView key={`${business.id}:${synthetic}`} business={business} details={details} refresh={()=>{live.retry();details.retry();}} refreshing={!synthetic&&live.loading} refreshError={!!live.error}/>;
}
function BackControl(){
  const router=useRouter();const {locale,colors}=usePreview();
  return <Pressable accessibilityRole="button" accessibilityLabel={profileCopy[locale].back} onPress={()=>router.canGoBack()?router.back():router.replace('/')} style={{width:48,height:48,borderRadius:24,backgroundColor:colors.surface,alignItems:'center',justifyContent:'center'}}><Icon name="back"/></Pressable>;
}
function ProfileState({loading,message,retry}:{loading:boolean;message:string;retry?:()=>void}){
  const {t,colors}=usePreview();const insets=useSafeAreaInsets();
  return <View style={{flex:1,backgroundColor:colors.background,paddingTop:insets.top}}><View style={{paddingHorizontal:p.inset}}><BackControl/></View><ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{...box}}>{loading?<><View style={{height:220,borderRadius:p.radius,backgroundColor:colors.soft}}/><ActivityIndicator color={colors.accent}/><Label>{t.catalogueLoading}</Label></>:<><Label accessibilityRole={retry?'alert':'header'} selectable>{message}</Label>{retry?<Action title={t.retry} onPress={retry}/>:<Action title={t.exploreAction} href="/explore"/>}</>}</ScrollView></View>;
}
function useReducedMotion(){
  const [reduced,setReduced]=useState(true);
  useEffect(()=>{let mounted=true;void Promise.resolve(AccessibilityInfo.isReduceMotionEnabled()).then(value=>{if(mounted&&typeof value==='boolean')setReduced(value);},()=>undefined);const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);return()=>{mounted=false;sub?.remove();};},[]);
  return reduced;
}
function ProfileView({business:b,details,refresh,refreshing,refreshError}:{business:ProfileModel;details:ReturnType<typeof useProfileDetails>;refresh:()=>void;refreshing:boolean;refreshError:boolean}){
  const {t,locale,colors,setDraft,favorites,toggleFavorite}=usePreview();const c=profileCopy[locale];const insets=useSafeAreaInsets();
  const interactive=useSyncExternalStore(subscribeHydration,clientHydrated,serverHydrated);
  const params=useLocalSearchParams<{discovery?:string;locationId?:string}>();const reduced=useReducedMotion();
  const scroll=useRef<ComponentRef<typeof ScrollView>>(null);const positions=useRef<Partial<Record<Section,number>>>({});
  const [active,setActive]=useState<Section>('services');const [navHeight,setNavHeight]=useState(48);const [shareError,setShareError]=useState(false);const [directionsError,setDirectionsError]=useState(false);
  const sections:Section[]=b.staff.length?['services','team','reviews','about']:['services','reviews','about'];
  const selection={discovery:params.discovery,locationId:params.locationId,synthetic:b.synthetic};
  const book=profileBookingPath(b,selection) as Href|null;
  const eligible=eligibleProfileServices(b).filter(s=>!params.locationId||s.locationIds.includes(params.locationId));
  const price=eligible.length?Math.min(...eligible.map(s=>s.priceCents)):null;
  const context=params.discovery?validatedDiscovery(params.discovery):null;
  const returnTo=profileReturnPath(b,selection) as Href;
  const logo=b.media.find(media=>media.kind==='logo'),logoUrl=logo?homeMediaUrl(logo.id):null;
  const configured=process.env.EXPO_PUBLIC_SITE_URL??null;
  const shareUrl=b.synthetic?null:canonicalBookingUrl(configured,b.slug,configured??'');
  const jump=(section:Section)=>{setActive(section);scroll.current?.scrollTo({y:Math.max(0,(positions.current[section]??0)-navHeight),animated:!reduced});};
  const track=(event:NativeSyntheticEvent<NativeScrollEvent>)=>{const y=event.nativeEvent.contentOffset.y+navHeight+20;const current=sections.filter(s=>(positions.current[s]??Infinity)<=y).at(-1);if(current)setActive(current);};
  async function directions(){if(!b.location)return;setDirectionsError(false);const {latitude,longitude,address,city}=b.location;const query=latitude!==null&&longitude!==null?`${latitude},${longitude}`:`${address}, ${city}, Cyprus`;const url=process.env.EXPO_OS==='ios'?`https://maps.apple.com/?q=${encodeURIComponent(query)}`:`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;try{await Linking.openURL(url);}catch{setDirectionsError(true);}}
  return <View style={{flex:1,backgroundColor:colors.background}}>
    <View style={{paddingTop:insets.top,paddingHorizontal:p.inset,backgroundColor:colors.background}}><View style={{width:'100%',maxWidth:p.maxWidth,alignSelf:'center',flexDirection:'row',alignItems:'center',gap:p.gap,paddingVertical:4}}><BackControl/><View style={{flex:1}}/>{shareUrl&&<Pressable accessibilityRole="button" accessibilityLabel={c.share} onPress={()=>{setShareError(false);void Share.share({message:shareUrl,url:shareUrl}).catch(()=>setShareError(true));}} style={{width:48,height:48,borderRadius:24,backgroundColor:colors.surface,alignItems:'center',justifyContent:'center'}}><Icon name="share"/></Pressable>}{b.synthetic?<Pressable accessibilityRole="button" accessibilityLabel={favorites.includes(b.id)?t.saved:t.save} disabled={!interactive} aria-pressed={favorites.includes(b.id)} accessibilityState={{selected:favorites.includes(b.id),disabled:!interactive}} onPress={()=>toggleFavorite(b.id)} style={{width:48,height:48,borderRadius:24,backgroundColor:colors.surface,alignItems:'center',justifyContent:'center'}}><Icon name="heart" color={favorites.includes(b.id)?colors.accent:colors.text}/></Pressable>:<HomeFavorite businessId={b.id} name={b.name} returnTo={returnTo}/>}</View></View>
    <ScrollView ref={scroll} style={{flex:1}} contentContainerStyle={{width:'100%',maxWidth:p.maxWidth,alignSelf:'center',paddingBottom:p.section}} contentInsetAdjustmentBehavior="automatic" stickyHeaderIndices={[2]} onMomentumScrollEnd={track} onScrollEndDrag={track} refreshControl={!b.synthetic?<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent}/>:undefined}>
      <ProfileGallery images={b.images} synthetic={b.synthetic} name={b.name}/>{logoUrl&&<Image source={{uri:logoUrl,headers:mediaTunnelHeaders(logoUrl)}} contentFit="contain" cachePolicy="none" style={{width:64,height:64,margin:16}} accessibilityLabel={`${b.name} logo`}/>}
      <View style={{...box,paddingBottom:p.gap}}>
        {b.synthetic&&<Label kind="small" style={{color:colors.muted}}>{c.demo}</Label>}
        <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:p.gap}}><Label kind="small" style={{color:colors.muted,fontWeight:'600'}}>{b.categoryName[locale]}</Label>{b.verificationState==='verified'?<View style={{flexDirection:'row',gap:4,alignItems:'center'}}><Icon name="check" size={16} color={colors.success}/><Label kind="small" style={{color:colors.success}}>{c.verified}</Label></View>:!b.synthetic&&<Label kind="small" style={{color:colors.muted}}>{t.catalogueUnverified}</Label>}</View>
        <Label accessibilityRole="header" selectable style={{fontSize:p.heroSize,lineHeight:p.heroSize*1.15,fontWeight:'600',letterSpacing:-0.8}}>{b.name}</Label>
        {b.averageRating!==null&&b.reviewCount>0?<View style={{flexDirection:'row',alignItems:'center',gap:4}}><Icon name="star" size={16}/><Label kind="small">{b.averageRating.toFixed(1)} ({b.reviewCount})</Label></View>:<Label kind="muted">{c.noReviews}</Label>}
        {b.location&&<View style={{flexDirection:'row',alignItems:'center',gap:p.gap}}><Icon name="pin" size={16} color={colors.muted}/><Label kind="muted" style={{flex:1}}>{b.location.address}, {b.location.city}</Label><Pressable accessibilityRole="button" accessibilityLabel={c.directions} onPress={()=>void directions()} style={{minHeight:tokens.touch,justifyContent:'center'}}><Label kind="small" style={{color:colors.accent,fontWeight:'600'}}>{c.directions}</Label></Pressable></View>}
        {!!params.discovery&&!context&&<Label accessibilityRole="alert">{c.invalid}</Label>}
        {context&&<Link href={`/explore?discovery=${encodeURIComponent(context)}`}><Label kind="small" style={{color:colors.accent}}>{t.bookingDiscover}</Label></Link>}
        {refreshError&&<View style={{gap:p.gap}}><Label accessibilityRole="alert">{t.catalogueError}</Label><Action title={t.retry} onPress={refresh}/></View>}{shareError&&<Label accessibilityRole="alert">{c.shareError}</Label>}{directionsError&&<Label accessibilityRole="alert">{c.directionsError}</Label>}
      </View>
      <View role="tablist" accessibilityLabel={t.businessProfile} onLayout={e=>setNavHeight(e.nativeEvent.layout.height)} style={{flexDirection:'row',paddingHorizontal:p.inset,backgroundColor:colors.background,borderBottomWidth:1,borderBottomColor:colors.border}}>{sections.map(section=><Pressable key={section} accessibilityRole="tab" accessibilityLabel={c[section]} aria-selected={active===section} accessibilityState={{selected:active===section}} onPress={()=>jump(section)} style={{flex:1,minHeight:tokens.touch,paddingVertical:p.gap,justifyContent:'center',alignItems:'center',borderBottomWidth:2,borderBottomColor:active===section?colors.accent:'transparent'}}><Label kind="small" style={{fontWeight:'600',color:active===section?colors.accent:colors.muted}}>{c[section]}</Label></Pressable>)}</View>
      <View onLayout={e=>{positions.current.services=e.nativeEvent.layout.y;}} style={box}><Label accessibilityRole="header" style={{fontSize:p.titleSize,fontWeight:'600'}}>{c.services}</Label>{b.services.length?b.services.map(service=>{
        const href=profileServicePath(b,{...selection,serviceId:service.id}) as Href|null;
        return <View key={service.id} style={{padding:p.inset,borderRadius:p.radius,borderCurve:'continuous',backgroundColor:colors.surface,gap:p.gap}}><View style={{flexDirection:'row',justifyContent:'space-between',gap:p.gap}}><Label style={{fontWeight:'600',flex:1}}>{service.name}</Label><Label style={{fontWeight:'600'}}>{money(service.priceCents,locale)}</Label></View><View style={{flexDirection:'row',alignItems:'center',gap:4}}><Icon name="clock" size={14} color={colors.muted}/><Label kind="muted">{service.durationMinutes} {t.minutes}</Label></View>{!!service.description&&<Label kind="muted">{service.description}</Label>}{href&&<Link href={href} asChild><Pressable accessibilityRole="link" accessibilityLabel={`${c.availability}: ${service.name}`} style={{alignSelf:'flex-end',minHeight:48,paddingHorizontal:p.inset,justifyContent:'center',backgroundColor:colors.soft,borderRadius:24}}><Label kind="small" style={{color:colors.accent,fontWeight:'600'}}>{c.book} ›</Label></Pressable></Link>}</View>;
      }):<><Label>{c.noServices}</Label><Label kind="muted">{c.noServicesBody}</Label></>}</View>
      {b.staff.length>0&&<View onLayout={e=>{positions.current.team=e.nativeEvent.layout.y;}} style={{paddingVertical:p.gap,gap:p.gap}}><Label accessibilityRole="header" style={{paddingHorizontal:p.inset,fontSize:p.titleSize,fontWeight:'600'}}>{c.team}</Label><ScrollView horizontal directionalLockEnabled showsHorizontalScrollIndicator={false} contentContainerStyle={{paddingHorizontal:p.inset,gap:p.section}}>{b.staff.map(person=><View key={person.id} style={{width:100,alignItems:'center',gap:8}}><ProfessionalAvatar business={b} staffId={person.id} name={person.name} size={p.avatar}/><Label kind="small" style={{fontWeight:'600',textAlign:'center'}}>{person.name}</Label>{!!b.staffRoles?.[person.id]&&<Label kind="muted" style={{textAlign:'center'}}>{b.staffRoles[person.id]}</Label>}</View>)}</ScrollView></View>}
      <View onLayout={e=>{positions.current.reviews=e.nativeEvent.layout.y;}} style={box}><ProfileReviews businessId={b.id} synthetic={b.synthetic}/></View>
      <View onLayout={e=>{positions.current.about=e.nativeEvent.layout.y;}} style={box}><ProfileAbout business={b} details={details.details} offer={details.offer} loading={details.loading} error={details.error} retry={details.retry}/></View>
    </ScrollView>
    <View style={{backgroundColor:colors.surface,paddingHorizontal:p.inset,paddingTop:p.gap,paddingBottom:Math.max(insets.bottom,p.gap),borderTopWidth:1,borderTopColor:colors.border}}><View style={{width:'100%',maxWidth:p.maxWidth,alignSelf:'center',flexDirection:'row',alignItems:'center',gap:p.gap}}><View style={{flex:1,gap:4}}>{book&&price!==null?<><Label kind="muted">{c.from}</Label><Label style={{fontSize:p.titleSize,fontWeight:'600'}}>{money(price,locale)}</Label></>:<Label kind="muted">{c.noServices}</Label>}</View>{book&&<Link href={book} asChild><Pressable accessibilityRole="link" accessibilityLabel={c.bookAppointment} onPress={()=>{if(b.synthetic)setDraft(createDraft(b.slug));}} style={{minHeight:52,flex:1,paddingHorizontal:p.gap,paddingVertical:p.gap,borderRadius:p.smallRadius,backgroundColor:colors.accent,justifyContent:'center',alignItems:'center'}}><Label style={{color:colors.onAccent,fontWeight:'600',textAlign:'center'}}>{c.bookAppointment}</Label></Pressable></Link>}</View></View>
  </View>;
}
