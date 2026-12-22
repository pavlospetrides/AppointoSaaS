import {useMemo} from 'react';
import {ActivityIndicator,Pressable,ScrollView,View} from 'react-native';
import {useRouter,type Href} from 'expo-router';
import {taxonomyCopy} from '@rantelio/i18n';
import type {PlatformCategory} from '@rantelio/contracts';
import {Action,Icon,Label,ProviderCard} from '../components/ui';
import {usePreview} from '../lib/preview-context';
import {LiveCatalogue} from './marketplace';
import {usePlatformTaxonomy} from './platform-taxonomy';
import {categoryEntryQuery,clearCategoryQuery,syntheticCategoryResults} from './category-discovery-model';

export function CategoryDiscovery({entry,discovery,synthetic=false}:{entry:unknown;discovery:unknown;synthetic?:boolean}){
 const {colors,locale,t,state}=usePreview();const router=useRouter();const c=taxonomyCopy[locale];
 const metadata=usePlatformTaxonomy(synthetic);
 const query=useMemo(()=>{try{return categoryEntryQuery(discovery,entry);}catch{return null;}},[discovery,entry]);
 const category=metadata.data.find(x=>x.slug===entry);
 const area=query?.city||query?.district||'';const city=area?(/^(limassol|λεμεσός)$/i.test(area)?t.limassol:/^(nicosia|λευκωσία)$/i.test(area)?t.nicosia:area):'';
 const other=(query?`/explore?discovery=${encodeURIComponent(JSON.stringify(clearCategoryQuery(query)))}${synthetic?'&preview=synthetic':''}`:`/explore${synthetic?'?preview=synthetic':''}`) as Href;
 const header=<View style={{gap:28}}><View style={{flexDirection:'row',alignItems:'center',gap:12}}><Pressable accessibilityRole="button" accessibilityLabel={t.back} onPress={()=>router.canGoBack()?router.back():router.replace((synthetic?'/?preview=synthetic':'/') as Href)} style={{width:44,height:44,justifyContent:'center',alignItems:'center'}}><Icon name="back" size={22}/></Pressable><Label accessibilityRole="header" style={{fontWeight:'600',fontSize:21,flex:1}}>{category?.name[locale]??c.heading}</Label></View><View style={{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:4}}><Icon name="pin" size={17}/><Label kind="muted">{city||c.allCities}{city?`, ${t.country}`:''}</Label></View>{synthetic&&<Label kind="small">{t.demo} · {t.demoShort}</Label>}</View>;
 const frame=(body:React.ReactNode)=><ScrollView style={{flex:1,backgroundColor:colors.background}} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{flexGrow:1,padding:20,paddingBottom:48,gap:24,width:'100%',maxWidth:720,alignSelf:'center'}}>{header}{body}</ScrollView>;
 const empty=category?<CategoryEmpty category={category} city={city} other={other}/>:null;
 if(!query)return frame(<><Label accessibilityRole="alert">{c.invalid}</Label><Action title={c.other} href={other}/></>);
 if(metadata.loading)return frame(<View style={{flex:1,justifyContent:'center',alignItems:'center',gap:12}}><ActivityIndicator color={colors.accent}/><Label>{t.catalogueLoading}</Label></View>);
 if(metadata.error)return frame(<><Label accessibilityRole="alert">{t.catalogueError}</Label><Action title={t.retry} onPress={metadata.retry}/></>);
 if(!category)return frame(<><Label accessibilityRole="alert">{c.invalid}</Label><Action title={c.other} href={other}/></>);
 if(synthetic){
  if(state==='loading')return frame(<ActivityIndicator color={colors.accent} accessibilityLabel={t.catalogueLoading}/>);
  if(state==='error')return frame(<Label accessibilityRole="alert">{t.catalogueError}</Label>);
  const results=state==='empty'?[]:syntheticCategoryResults(query);
  return frame(results.length?<>{results.map(r=><ProviderCard key={r.provider.id} provider={r.provider} startingPriceCents={r.startingPriceCents}/>)}</>:empty);
 }
 return <LiveCatalogue initialCategory={category.slug} categoryPresentation={{header,empty,other:<Action title={c.other} href={other}/>}}/>;
}
function CategoryEmpty({category,city,other}:{category:PlatformCategory;city:string;other:Href}){
 const {locale,colors}=usePreview();const c=taxonomyCopy[locale];
 return <View style={{flex:1,minHeight:420,justifyContent:'center',alignItems:'center',gap:22,paddingHorizontal:16,paddingBottom:56}}><View style={{width:112,height:112,borderRadius:36,alignItems:'center',justifyContent:'center',backgroundColor:colors.surface}}><Icon name={category.icon} size={56} color={colors.accent}/></View><View style={{gap:12,alignItems:'center'}}><Label accessibilityRole="header" style={{fontSize:27,fontWeight:'600',textAlign:'center',lineHeight:34}}>{c.emptyTitle(category.name[locale])}</Label><Label kind="muted" style={{textAlign:'center',fontSize:16,lineHeight:25,maxWidth:330}}>{c.emptyBody(category.name[locale],city)}</Label></View><Action title={c.other} href={other}/></View>;
}
