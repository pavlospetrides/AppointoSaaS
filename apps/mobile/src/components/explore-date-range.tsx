import {useState} from 'react';
import {Pressable,View} from 'react-native';
import {exploreCopy} from '@rantelio/i18n';
import {usePreview} from '../lib/preview-context';
import {monthGrid,shiftMonth} from '../features/booking-calendar-model';
import {Icon,Label} from './ui';

/** Marketplace dates have no business-specific closed/full/availability classifications. */
export function ExploreDateRange({from,to,today,onChange}:{from:string|null;to:string|null;today:string;onChange:(from:string,to:string)=>void}){
 const {colors,locale}=usePreview();const c=exploreCopy[locale];const [month,setMonth]=useState((from??today).slice(0,7)+'-01');const [edge,setEdge]=useState<'from'|'to'>('from');
 const format=(day:string,options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat(locale==='el'?'el-CY':'en-CY',{timeZone:'UTC',...options}).format(new Date(`${day}T12:00:00Z`));
 const pick=(day:string)=>{if(edge==='from'){onChange(day,day);setEdge('to');}else{onChange(from??day,day);setEdge('from');}};
 return <View style={{gap:12}}><View style={{flexDirection:'row',gap:12}}>{(['from','to'] as const).map(v=><Pressable key={v} accessibilityRole="button" aria-pressed={edge===v} accessibilityState={{selected:edge===v}} accessibilityLabel={`${v==='from'?c.start:c.end}: ${(v==='from'?from:to)?format((v==='from'?from:to)!,{day:'numeric',month:'short',year:'numeric'}):'—'}`} onPress={()=>setEdge(v)} style={{flex:1,padding:12,minHeight:64,borderRadius:12,borderWidth:1,borderColor:edge===v?colors.accent:colors.border,backgroundColor:colors.background}}><Label kind="small" style={{color:colors.muted}}>{v==='from'?c.start:c.end}</Label><Label style={{fontWeight:'600',fontSize:14}}>{v==='from'?from??'—':to??'—'}</Label></Pressable>)}</View>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Pressable accessibilityRole="button" accessibilityLabel={c.previous} onPress={()=>setMonth(shiftMonth(month,-1))} style={{width:48,height:48,justifyContent:'center',alignItems:'center'}}><Icon name="back" size={18}/></Pressable><Label style={{fontWeight:'600'}}>{format(month,{month:'long',year:'numeric'})}</Label><Pressable accessibilityRole="button" accessibilityLabel={c.next} onPress={()=>setMonth(shiftMonth(month,1))} style={{width:48,height:48,justifyContent:'center',alignItems:'center',transform:[{rotate:'180deg'}]}}><Icon name="back" size={18}/></Pressable></View>
  <View style={{flexDirection:'row'}}>{Array.from({length:7},(_,i)=>new Date(Date.UTC(2026,11,7+i)).toISOString().slice(0,10)).map(day=><Label key={day} kind="small" style={{width:'14.285%',textAlign:'center',color:colors.muted}}>{format(day,{weekday:'narrow'})}</Label>)}</View>
  <View style={{flexDirection:'row',flexWrap:'wrap'}}>{monthGrid(month).map((day,index)=>{const disabled=!!day&&day<today;const selected=!!day&&!!from&&!!to&&from<=day&&day<=to;return day?<Pressable key={day} testID={`explore-date-${day}`} accessibilityRole="button" accessibilityLabel={format(day,{dateStyle:'full'})} aria-pressed={selected} accessibilityState={{selected,disabled}} disabled={disabled} onPress={()=>pick(day)} style={{width:'14.285%',minHeight:48,alignItems:'center',justifyContent:'center',opacity:disabled?.35:1,backgroundColor:selected?colors.accent:'transparent',borderRadius:24}}><Label style={{fontSize:14,color:selected?colors.onAccent:colors.text}}>{Number(day.slice(-2))}</Label></Pressable>:<View key={index} style={{width:'14.285%',height:48}}/>;})}</View>
  <Label kind="small" style={{color:colors.muted}}>{c.rangeHint}</Label>
 </View>;
}
