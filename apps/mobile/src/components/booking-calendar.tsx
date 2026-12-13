import {ActivityIndicator,Pressable,View,useWindowDimensions} from 'react-native';
import {calendarCopy} from '@rantelio/i18n';
import {profileTokens as p,tokens} from '@rantelio/design-tokens';
import {usePreview} from '../lib/preview-context';
import {Label,Icon} from './ui';
import {monthGrid,shiftMonth} from '../features/booking-calendar-model';
import type {DayStates} from '../features/booking-calendar-model';

export function BookingCalendar({month,date,min,max,today,days,loading,error,onMonth,onDate,retry,children}:{month:string;date:string;min:string;max:string;today:string;days:DayStates;loading:boolean;error:boolean;onMonth:(month:string)=>void;onDate:(date:string)=>void;retry:()=>void;children?:React.ReactNode}){
 const {locale,colors}=usePreview();const c=calendarCopy[locale];const {width}=useWindowDimensions();
 const tag=locale==='el'?'el-CY':'en-CY';const format=(day:string,options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat(tag,{timeZone:'UTC',...options}).format(new Date(`${day}T12:00:00Z`));
 const previous=shiftMonth(month,-1),next=shiftMonth(month,1);const grid=monthGrid(month);
 return <View style={{gap:p.inset}}>
  <Label accessibilityRole="header" style={{fontWeight:'600',fontSize:p.titleSize}}>{c.choose}</Label>
  <View style={{flexDirection:width>=700?'row':'column',gap:p.section}}>
   <View style={{flex:1,borderRadius:p.radius,borderCurve:'continuous',backgroundColor:colors.surface,padding:p.gap,gap:p.gap}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:4}}><Label accessibilityRole="header" style={{flex:1,fontWeight:'600'}}>{format(month,{month:'long',year:'numeric'})}</Label>{([[previous,c.previous,'back'],[next,c.next,'arrow']] as const).map(([value,label,icon])=>{const disabled=value<min.slice(0,7)+'-01'||value>max.slice(0,7)+'-01';return <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={()=>onMonth(value!)} style={{width:44,height:44,alignItems:'center',justifyContent:'center',opacity:disabled?.3:1}}><Icon name={icon as 'back'|'arrow'} size={18}/></Pressable>;})}</View>
    <View style={{flexDirection:'row'}}>{Array.from({length:7},(_,i)=><View key={i} style={{width:`${100/7}%`,alignItems:'center'}}><Label kind="small" style={{color:colors.muted}}>{format(`2026-12-${String(7+i).padStart(2,'0')}`,{weekday:'narrow'})}</Label></View>)}</View>
    <View accessibilityLabel={c.choose} style={{flexDirection:'row',flexWrap:'wrap'}}>{grid.map((day,i)=>{
     if(!day)return <View key={`blank-${i}`} style={{width:`${100/7}%`,minHeight:tokens.touch}}/>;
     const outside=day<min||day>max;const state=outside?'outside':days[day]??'unknown';const selected=day===date&&state==='available';const disabled=state!=='available';const label=`${format(day,{weekday:'long',year:'numeric',month:'long',day:'numeric'})}, ${c[state]}${day===today?`, ${c.today}`:''}`;
     return <View key={day} style={{width:`${100/7}%`,padding:2}}><Pressable testID={`calendar-day-${day}`} accessibilityRole="button" aria-pressed={selected} accessibilityLabel={label} accessibilityState={{disabled,selected}} disabled={disabled} onPress={()=>onDate(day)} style={{minHeight:tokens.touch,borderRadius:10,alignItems:'center',justifyContent:'center',borderWidth:day===today?1:0,borderColor:colors.accent,backgroundColor:selected?colors.accent:state==='fully_booked'?colors.calendarFull:state==='closed'?colors.soft:colors.surface,gap:2}}><Label kind="small" style={{fontWeight:selected?'700':'400',textDecorationLine:state==='closed'?'line-through':'none',color:selected?colors.onAccent:state==='fully_booked'?colors.danger:disabled?colors.muted:colors.text}}>{Number(day.slice(-2))}</Label>{state==='unknown'?<Label style={{fontSize:8,color:colors.muted}}>?</Label>:state==='available'&&!selected?<View style={{width:3,height:3,borderRadius:2,backgroundColor:colors.accent}}/>:null}</Pressable></View>;
    })}</View>
    <View style={{height:1,backgroundColor:colors.border}}/>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:p.gap}}>{(['available','fully_booked','closed','unavailable'] as const).map(state=><View key={state} style={{flexDirection:'row',alignItems:'center',gap:4}}><Label kind="small" style={{color:state==='fully_booked'?colors.danger:colors.muted,textDecorationLine:state==='closed'?'line-through':'none'}}>{state==='available'?'●':state==='fully_booked'?'■':state==='closed'?'×':'–'}</Label><Label kind="small" style={{color:colors.muted}}>{c[state]}</Label></View>)}</View>
    {loading&&<View accessibilityLiveRegion="polite" style={{flexDirection:'row',gap:8}}><ActivityIndicator color={colors.accent}/><Label kind="small">{c.loading}</Label></View>}
    {error&&<View style={{gap:8}}><Label accessibilityRole="alert">{c.error}</Label><Pressable accessibilityRole="button" onPress={retry} style={{minHeight:44,justifyContent:'center'}}><Label style={{color:colors.accent,fontWeight:'600'}}>{c.refresh}</Label></Pressable></View>}
   </View>
   <View style={{flex:width>=700?1:undefined,gap:p.gap}}>{children}</View>
  </View>
 </View>;
}
