import {KeyboardInput} from '../components/keyboard-form';
import {useMemo,useState,useSyncExternalStore} from 'react';
import {ActivityIndicator,FlatList,Pressable,RefreshControl,ScrollView,View,useWindowDimensions} from 'react-native';
import {Link,useLocalSearchParams,useRouter} from 'expo-router';
import type {Href} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {homeTokens as h,tokens} from '@rantelio/design-tokens';
import {homeCopy,marketplaceCopy,taxonomyCopy} from '@rantelio/i18n';
import {marketplaceQuerySchema} from '@rantelio/contracts';
import type {MarketplaceQuery,MarketplaceResult,PlatformCategory} from '@rantelio/contracts';
import {discoveryArea,cyprusDate,marketplaceTodayQuery,searchMarketplace} from '@rantelio/api-client';
import {useMarketplace} from '@rantelio/api-client/customer-react';
import {findProviders,previewPlatformCategories} from '@rantelio/preview';
import {usePreview} from '../lib/preview-context';
import {authClient} from '../lib/auth-client';
import {Action,Chip,Icon,Label,Notice,photos} from '../components/ui';
import {NotificationNavigation} from '../components/notification-navigation';
import {HomeBusinessCard,homeMediaUrl} from '../components/home-card';
import type {HomeBusiness} from '../components/home-card';
import {useHomeFeed} from './home-data';
import {usePlatformTaxonomy} from './platform-taxonomy';
import {categoryDiscoveryHref} from './category-discovery-model';

const subscribeHydration=()=>()=>{};
const clientReady=()=>true;
const serverReady=()=>false;

const load=(query:MarketplaceQuery,signal:AbortSignal)=>authClient?searchMarketplace(authClient,query,signal):Promise.reject(Error('unconfigured'));
type Category=PlatformCategory;
type Feed=ReturnType<typeof useHomeFeed>;
const discoveryHref=(query:MarketplaceQuery):Href=>`/explore?discovery=${encodeURIComponent(JSON.stringify(marketplaceQuerySchema.parse({...query,cursor:null})))}`;

function fromResult(r:MarketplaceResult,locale:'en'|'el',query:MarketplaceQuery):HomeBusiness{
  const cover=r.business.media.find(m=>m.kind==='cover'),logo=r.business.media.find(m=>m.kind==='logo');
  return {id:r.business.id,slug:r.business.slug,name:r.business.name,category:r.business.categoryName[locale],area:r.location.city,price:r.service.priceCents,rating:r.business.averageRating,reviews:r.business.reviewCount,image:cover?homeMediaUrl(cover.id):null,logo:logo?homeMediaUrl(logo.id):null,discovery:JSON.stringify({...query,cursor:null})};
}
export function LiveHome(){
  const {city,locale,t}=usePreview();const {discovery}=useLocalSearchParams<{discovery?:string}>();
  const parsed=useMemo(()=>{try{return marketplaceQuerySchema.safeParse(discovery?JSON.parse(discovery):discoveryArea(city));}catch{return marketplaceQuerySchema.safeParse({invalid:true});}},[city,discovery]);
  const query=parsed.success?parsed.data:{};
  const feed=useHomeFeed(load,query,!!authClient&&parsed.success);
  const taxonomy=usePlatformTaxonomy();
  const today=marketplaceTodayQuery(query,cyprusDate());
  const available=useMarketplace(load,today??{},!!authClient&&parsed.success&&today!==null);
  const items=feed.items.map(r=>fromResult(r,locale,query));
  const todayItems=available.data?.results.filter(r=>r.offer!==null).map(r=>fromResult(r,locale,today??query))??[];
  return <HomeView items={items} categories={taxonomy.data} categoryLoading={taxonomy.loading} query={query} feed={{...feed,retry:()=>{feed.retry();available.retry();}}} todayItems={todayItems} todayQuery={today} refresh={()=>{feed.refresh();available.retry();taxonomy.retry();}}
    notice={!parsed.success?homeCopy[locale].invalid:!authClient?t.catalogueUnavailable:undefined}
    categoryError={taxonomy.error} retryCategories={taxonomy.retry}
    todayError={available.error&&feed.resolved&&feed.items.length>0} retryToday={available.retry}/>;
}

/** Preview fixtures remain opt-in and never participate in the live loader. */
export function SyntheticHome(){
  const {city,locale,t,state,setState}=usePreview();
  const items=findProviders({city}).map(p=>({id:p.id,slug:p.id,name:p.name,category:t[p.category],area:p.area[locale],price:Math.min(...p.services.map(s=>s.priceCents)),rating:null,reviews:0,image:photos[p.image]??null,synthetic:true}));
  const categories=previewPlatformCategories;
  const feed={items:[],loading:state==='loading',refreshing:false,loadingMore:false,hasMore:false,error:state==='error',errorCode:null,resolved:state!=='loading',more:()=>{},refresh:()=>setState('content'),retry:()=>setState('content')} as unknown as Feed;
  return <HomeView synthetic items={state==='empty'||state==='loading'?[]:items} categories={categories} query={{}} feed={feed} todayItems={[]} todayQuery={null} refresh={feed.refresh}/>;
}

function SectionTitle({title,href}:{title:string;href:Href}){
  const {locale,colors}=usePreview();
  return <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:h.gap,paddingHorizontal:h.inset}}>
    <Label accessibilityRole="header" style={{fontSize:h.sectionSize,fontWeight:'600',flex:1}}>{title}</Label>
    <Link href={href} asChild><Pressable accessibilityRole="link" accessibilityLabel={`${homeCopy[locale].all}: ${title}`} style={{minHeight:tokens.touch,justifyContent:'center'}}><Label kind="small" style={{color:colors.accent,fontWeight:'600'}}>{homeCopy[locale].all}</Label></Pressable></Link>
  </View>;
}
function Carousel({items,title,href}:{items:HomeBusiness[];title:string;href:Href}){
  const {width}=useWindowDimensions();const cardWidth=Math.min(h.cardWidth,width-h.inset*2-24);
  return <View style={{gap:h.gap}}><SectionTitle title={title} href={href}/><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{paddingHorizontal:h.inset,gap:h.gap}} directionalLockEnabled>{items.map(item=><HomeBusinessCard key={item.id} business={item} width={cardWidth}/>)}</ScrollView></View>;
}
function Skeleton(){
  const {colors,t}=usePreview();
  return <View accessibilityLabel={t.catalogueLoading} accessibilityLiveRegion="polite" style={{padding:tokens.spacing.section,gap:h.gap}}><View style={{height:180,borderRadius:h.cardRadius,backgroundColor:colors.soft}}/><View style={{height:20,width:'65%',borderRadius:8,backgroundColor:colors.soft}}/><View style={{height:16,width:'45%',borderRadius:8,backgroundColor:colors.soft}}/><ActivityIndicator color={colors.accent}/><Label kind="small">{t.catalogueLoading}</Label></View>;
}
function HomeView({items,categories,query,feed,todayItems,todayQuery,refresh,notice,synthetic=false,categoryError=false,categoryLoading=false,retryCategories,todayError=false,retryToday}:{items:HomeBusiness[];categories:readonly Category[];query:MarketplaceQuery;feed:Feed;todayItems:HomeBusiness[];todayQuery:MarketplaceQuery|null;refresh:()=>void;notice?:string;synthetic?:boolean;categoryError?:boolean;categoryLoading?:boolean;retryCategories?:()=>void;todayError?:boolean;retryToday?:()=>void}){
  const {colors,locale,t,city,setCity}=usePreview();const c=homeCopy[locale];const router=useRouter();const insets=useSafeAreaInsets();
  const [search,setSearch]=useState('');const [locationOpen,setLocationOpen]=useState(false);
  const hydrated=useSyncExternalStore(subscribeHydration,clientReady,serverReady);
  // Render a lightweight, stable server shell; nested native lists mount after hydration.
  if(!hydrated)return <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{padding:h.inset,gap:h.gap,backgroundColor:colors.background}}><Label accessibilityRole="header" style={{fontSize:h.heroSize,fontWeight:'600'}}>{c.heading}</Label><Skeleton/>{items.map(business=><Link key={business.id} href={synthetic?`/business/${business.slug}?preview=synthetic`:`/business/${business.slug}`} accessibilityLabel={`${t.view}: ${business.name}`}><Label>{business.name}</Label></Link>)}</ScrollView>;
  const selected=query.city||query.district||(city==='limassol'?t.limassol:city==='nicosia'?t.nicosia:city);
  const cityLabel=selected?(/^(limassol|λεμεσός)$/i.test(selected)?t.limassol:/^(nicosia|λευκωσία)$/i.test(selected)?t.nicosia:selected):c.everywhere;
  const explore=(patch:MarketplaceQuery={})=>synthetic?`/explore?preview=synthetic&query=${encodeURIComponent(patch.search??'')}${patch.category?`&category=${encodeURIComponent(patch.category)}`:''}` as Href:discoveryHref({...query,...patch});
  const chooseCity=(value:string)=>{setCity(value);setLocationOpen(false);if(!synthetic)router.setParams({discovery:JSON.stringify(marketplaceQuerySchema.parse({...query,...discoveryArea(value),cursor:null}))});};
  const header=<View style={{gap:h.section,paddingTop:process.env.EXPO_OS==='ios'?h.gap:Math.max(insets.top,h.gap)}}>
    <View style={{paddingHorizontal:h.inset,gap:h.gap}}>
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
        <Link href={synthetic?'/?preview=synthetic':'/'} asChild><Pressable accessibilityRole="link" accessibilityLabel="Rantelio" style={{minHeight:tokens.touch,justifyContent:'center'}}><Label style={{fontWeight:'700',fontSize:h.sectionSize,letterSpacing:-1}}>rantelio<Label style={{color:colors.accent,fontWeight:'700'}}>.</Label></Label></Pressable></Link>
        <NotificationNavigation alwaysVisible/>
      </View>
      {synthetic&&<Label kind="small" style={{color:colors.muted}}>{t.demo} · {t.demoShort}</Label>}
      <Pressable accessibilityRole="button" accessibilityLabel={`${c.location}: ${cityLabel}`} accessibilityState={{expanded:locationOpen}} onPress={()=>setLocationOpen(v=>!v)} style={{flexDirection:'row',alignItems:'center',gap:8,minHeight:tokens.touch,alignSelf:'flex-start'}}><Icon name="pin" size={16}/><Label kind="small" style={{fontWeight:'500'}}>{cityLabel}{selected?`, ${t.country}`:''}</Label><View style={{transform:[{rotate:locationOpen?'90deg':'-90deg'}]}}><Icon name="back" size={12}/></View></Pressable>
      {locationOpen&&<View style={{padding:h.gap,gap:h.gap,backgroundColor:colors.surface,borderRadius:h.controlRadius}}><Label kind="small">{c.location}</Label><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{(['limassol','nicosia'] as const).map(value=><Chip key={value} title={t[value]} selected={selected.toLowerCase()===value} onPress={()=>chooseCity(value)}/>)}<Chip title={c.everywhere} selected={!selected} onPress={()=>chooseCity('')}/></View><Action title={t.exploreAction} href={explore()} secondary/><Label kind="muted">{marketplaceCopy[locale].manual}</Label></View>}
      <Label accessibilityRole="header" style={{fontSize:h.heroSize,fontWeight:'600',lineHeight:40,letterSpacing:-1}}>{c.heading}</Label>
      <View style={{flexDirection:'row',alignItems:'center',gap:h.gap,backgroundColor:colors.surface,borderRadius:h.controlRadius,borderCurve:'continuous',paddingHorizontal:h.gap,borderWidth:1,borderColor:colors.border}}>
        <View style={{flexShrink:0}}><Icon name="search" size={20} color={colors.muted}/></View><KeyboardInput accessibilityLabel={c.search} placeholder={c.search} placeholderTextColor={colors.muted} value={search} onChangeText={setSearch} maxLength={100} returnKeyType="search" onSubmitEditing={()=>router.push(explore({search}))} style={{flex:1,minWidth:0,minHeight:56,color:colors.text,fontSize:tokens.type.body,paddingVertical:h.gap}}/>
        <Link href={explore({search})} asChild><Pressable accessibilityRole="link" accessibilityLabel={t.search} style={{minWidth:40,minHeight:48,alignItems:'center',justifyContent:'center'}}><Icon name="arrow" size={20}/></Pressable></Link>
      </View>
    </View>
    <View style={{gap:14}}><View style={{paddingHorizontal:h.inset,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12}}><Label accessibilityRole="header" style={{fontWeight:'600',fontSize:18}}>{taxonomyCopy[locale].heading}</Label><Label kind="small" style={{color:colors.muted}}>{taxonomyCopy[locale].swipe} →</Label></View>
    {categories.length>0&&<ScrollView testID="home-category-rail" horizontal showsHorizontalScrollIndicator={false} directionalLockEnabled contentContainerStyle={{gap:12,paddingHorizontal:h.inset}}>{categories.map(category=><Link key={category.slug} href={categoryDiscoveryHref(Object.keys(query).length?query:discoveryArea(city),category.slug,synthetic) as Href} asChild><Pressable accessibilityRole="link" accessibilityLabel={category.name[locale]} style={{width:Math.max(h.categoryWidth,88),alignItems:'center',gap:10}}><View style={{width:64,height:64,borderRadius:20,borderCurve:'continuous',backgroundColor:colors.surface,alignItems:'center',justifyContent:'center'}}><Icon name={category.icon} size={27}/></View><Label kind="small" style={{textAlign:'center',lineHeight:18}}>{category.name[locale]}</Label></Pressable></Link>)}</ScrollView>}
    {categoryLoading&&categories.length===0&&<ActivityIndicator color={colors.accent} accessibilityLabel={t.catalogueLoading}/>}</View>
    {categoryError&&<View style={{paddingHorizontal:h.inset}}><Label accessibilityRole="alert">{t.catalogueError}</Label><Action title={t.retry} onPress={retryCategories}/></View>}
    <View style={{paddingHorizontal:h.inset}}><Link href={synthetic?'/assistant?preview=synthetic':'/assistant'} asChild><Pressable accessibilityRole="link" accessibilityLabel={`${c.assistant}. ${c.aiOff}`} style={{backgroundColor:h.assistant,borderRadius:h.cardRadius,borderCurve:'continuous',padding:tokens.spacing.section,gap:h.gap}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Icon name="spark" color={h.onAssistant} size={20}/><Label style={{color:h.onAssistant,fontWeight:'600'}}>{c.assistant}</Label><View style={{flex:1}}/><Icon name="arrow" color={h.onAssistant} size={20}/></View>
      <Label style={{color:h.onAssistant,fontSize:tokens.type.body,fontWeight:'600'}}>{c.assistantBody}</Label>
      <View style={{padding:12,borderRadius:12,backgroundColor:h.onAssistant,flexDirection:'row',gap:8,alignItems:'center'}}><Icon name="search" color={h.assistant} size={16}/><Label kind="small" style={{color:h.assistant}}>{c.prompt}</Label></View>
      <Label kind="small" style={{color:h.assistantSoft}}>{c.aiOff}</Label>
    </Pressable></Link></View>
    {notice&&<View style={{paddingHorizontal:h.inset}}><Notice>{notice}</Notice><Action title={t.exploreAction} href={explore()} secondary/></View>}
    {!notice&&<>
      <View style={{gap:4}}>{items.length>0?<Carousel title={c.near} items={items.slice(0,6)} href={explore()}/>:<SectionTitle title={c.near} href={explore()}/>}<Label kind="muted" style={{paddingHorizontal:h.inset}}>{selected?`${c.scope} ${cityLabel}.`:c.everywhere}</Label></View>
      {!!(query.search||query.category||query.maxPriceCents!==null&&query.maxPriceCents!==undefined||query.dateFrom)&&<View style={{paddingHorizontal:h.inset}}><Label kind="small">{c.filtered}</Label></View>}
      {todayItems.length>0&&todayQuery&&<Carousel title={c.today} items={todayItems} href={discoveryHref(todayQuery)}/>}
      {todayError&&<View style={{paddingHorizontal:h.inset}}><Label kind="small" accessibilityRole="alert">{c.today}: {t.catalogueError}</Label><Action title={t.retry} onPress={retryToday} secondary/></View>}
      {items.length>0&&<View style={{paddingHorizontal:h.inset,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:h.gap}}><Label accessibilityRole="header" style={{fontSize:h.sectionSize,fontWeight:'600'}}>{c.discover}</Label><Link href={synthetic?'/favorites?preview=synthetic':'/favorites'} asChild><Pressable accessibilityRole="link" accessibilityLabel={t.favorites} style={{minWidth:tokens.touch,minHeight:tokens.touch,alignItems:'center',justifyContent:'center'}}><Icon name="heart"/></Pressable></Link></View>}
    </>}
  </View>;
  return <FlatList data={notice?[]:items} keyExtractor={item=>item.id} renderItem={({item})=><View testID={`home-feed-${item.id}`} style={{paddingHorizontal:h.inset,paddingTop:h.section}}><HomeBusinessCard business={item}/></View>}
    style={{flex:1,backgroundColor:colors.background}} contentContainerStyle={{width:'100%',maxWidth:h.maxWidth,alignSelf:'center',paddingBottom:h.section+insets.bottom}}
    ListHeaderComponent={header} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
    refreshControl={<RefreshControl refreshing={feed.refreshing} onRefresh={refresh} tintColor={colors.accent} colors={[colors.accent]}/>}
    onEndReached={()=>{if(!notice&&feed.hasMore&&!feed.error)feed.more();}} onEndReachedThreshold={0.4} initialNumToRender={4} maxToRenderPerBatch={4} windowSize={7}
    ListEmptyComponent={!notice?(feed.loading?<Skeleton/>:!feed.error?<View style={{padding:tokens.spacing.section,gap:h.gap}}><Label kind="title">{t.noResults}</Label><Label kind="muted">{t.catalogueEmpty}</Label><Action title={t.exploreAction} href={explore()}/></View>:undefined):undefined}
    ListFooterComponent={!notice?<View style={{padding:tokens.spacing.section,gap:h.gap}}>{feed.error?<><Label accessibilityRole="alert" selectable>{feed.errorCode==='RATE_LIMITED'?marketplaceCopy[locale].rateLimited:t.catalogueError}</Label><Action title={t.retry} onPress={feed.retry}/></>:feed.loadingMore?<ActivityIndicator color={colors.accent}/>:feed.hasMore?<Action title={c.more} onPress={feed.more} secondary/>:items.length>0?<Label kind="muted" style={{textAlign:'center'}}>{c.end}</Label>:null}{items.length>0&&<Action title={c.refresh} onPress={refresh} secondary/>}</View>:undefined}/>;
}
