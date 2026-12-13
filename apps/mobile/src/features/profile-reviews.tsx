import {useEffect,useState} from 'react';
import {ActivityIndicator,Pressable,View} from 'react-native';
import {publicReviews} from '@rantelio/api-client';
import {accountCopy,profileCopy} from '@rantelio/i18n';
import {profileTokens as p,tokens} from '@rantelio/design-tokens';
import {Label,Icon} from '../components/ui';
import {authClient} from '../lib/auth-client';
import {useAuth} from '../lib/auth-context';
import {usePreview} from '../lib/preview-context';
import {ReviewReport} from './customer-account';

export function ProfileReviews({businessId,synthetic}:{businessId:string;synthetic:boolean}){
  return <Reviews key={`${businessId}:${synthetic}`} businessId={businessId} synthetic={synthetic}/>;
}
function Reviews({businessId,synthetic}:{businessId:string;synthetic:boolean}){
  const {locale,colors}=usePreview();const c=profileCopy[locale];const a=accountCopy[locale];const auth=useAuth();
  const actor=auth.loading?null:auth.access?.profile.id;
  const [offset,setOffset]=useState(0);const [attempt,setAttempt]=useState(0);
  const key=`${offset}:${attempt}`;
  const [state,setState]=useState<{key:string;data:Awaited<ReturnType<typeof publicReviews>>;error:boolean}|null>(null);
  useEffect(()=>{
    if(synthetic)return;
    const abort=new AbortController();
    void (async()=>{
      try{
        if(!authClient)throw Error('REVIEWS_UNAVAILABLE');
        const data=await publicReviews(authClient,businessId,offset,abort.signal);
        if(!abort.signal.aborted)setState({key,data,error:false});
      }catch{if(!abort.signal.aborted)setState({key,data:null,error:true});}
    })();
    return()=>abort.abort();
  },[businessId,offset,key,synthetic]);
  const current=state?.key===key;const loading=!synthetic&&!current;const data=current?state.data:null;
  const button=(title:string,onPress:()=>void)=><Pressable accessibilityRole="button" onPress={onPress} style={({pressed})=>({minHeight:tokens.touch,paddingHorizontal:p.inset,paddingVertical:p.gap,borderRadius:p.smallRadius,borderCurve:'continuous',backgroundColor:colors.soft,justifyContent:'center',opacity:pressed?.7:1})}><Label style={{color:colors.accent,fontWeight:'600'}}>{title}</Label></Pressable>;
  const date=(value:string)=>{const d=new Date(value);return Number.isNaN(d.getTime())?null:new Intl.DateTimeFormat(locale==='el'?'el-GR':'en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Europe/Nicosia'}).format(d);};
  return <View style={{gap:p.gap}}>
    <Label accessibilityRole="header" style={{fontSize:p.titleSize,fontWeight:'600'}}>{c.reviews}</Label>
    {loading&&<View accessibilityLiveRegion="polite" style={{flexDirection:'row',gap:p.gap,alignItems:'center',paddingVertical:p.inset}}><ActivityIndicator color={colors.accent}/><Label kind="muted">{a.loading}</Label></View>}
    {current&&state.error&&<><Label accessibilityRole="alert" selectable style={{color:colors.danger}}>{a.error}</Label>{button(a.retry,()=>setAttempt(n=>n+1))}</>}
    {(synthetic||current&&!state.error&&(!data||data.count===0))&&<View style={{backgroundColor:colors.surface,padding:p.inset,borderRadius:p.radius,borderCurve:'continuous',gap:p.gap}}><Icon name="star" color={colors.muted}/><Label style={{fontWeight:'600'}}>{c.noReviews}</Label><Label kind="muted">{c.noReviewsBody}</Label></View>}
    {data&&data.count>0&&<>
      <View style={{flexDirection:'row',alignItems:'center',gap:p.gap,paddingVertical:p.gap}}>
        <Icon name="star" color={colors.accent}/>{data.average!==null&&<Label selectable style={{fontSize:p.heroSize,fontWeight:'600',fontVariant:['tabular-nums']}}>{data.average.toFixed(2)}</Label>}
        <Label selectable kind="muted">{data.count} {c.reviews}</Label>
      </View>
      {data.reviews.map(r=><View key={r.id} style={{padding:p.inset,gap:p.gap,backgroundColor:colors.surface,borderRadius:p.radius,borderCurve:'continuous'}}>
        <View style={{flexDirection:'row',justifyContent:'space-between',gap:p.gap,flexWrap:'wrap'}}><Label selectable style={{fontWeight:'600'}}>{r.rating} / 5</Label>{date(r.createdAt)&&<Label selectable kind="small" style={{color:colors.muted}}>{date(r.createdAt)}</Label>}</View>
        {r.verifiedAppointment&&<Label kind="small" style={{color:colors.muted}}>{a.verified}</Label>}
        {!!r.body&&<Label selectable>{r.body}</Label>}
        {!!r.response&&<View style={{padding:p.gap,gap:p.gap,backgroundColor:colors.soft,borderRadius:p.smallRadius,borderCurve:'continuous'}}><Label style={{fontWeight:'600'}}>{a.response}</Label><Label selectable>{r.response}</Label>{r.responseAt&&date(r.responseAt)&&<Label selectable kind="small" style={{color:colors.muted}}>{date(r.responseAt)}</Label>}</View>}
        {actor&&<ReviewReport key={`${actor}:${r.id}`} user={actor} reviewId={r.id}/>}
      </View>)}
    </>}
    {current&&!state.error&&<View style={{flexDirection:'row',gap:p.gap,flexWrap:'wrap'}}>{offset>0&&button(c.previous,()=>setOffset(n=>Math.max(0,n-10)))}{data?.nextOffset!=null&&button(c.next,()=>setOffset(data.nextOffset!))}</View>}
  </View>;
}
