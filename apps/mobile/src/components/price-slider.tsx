import {useRef,type ComponentRef} from 'react';
import {View} from 'react-native';
import type {GestureResponderEvent} from 'react-native';
import {usePreview} from '../lib/preview-context';
import {exploreCopy} from '@rantelio/i18n';
export function PriceSlider({value,onChange}:{value:number;onChange:(value:number)=>void}){
 const {colors,locale}=usePreview();const track=useRef<ComponentRef<typeof View>>(null);
 const move=(event:GestureResponderEvent)=>{const x=event.nativeEvent.pageX;track.current?.measureInWindow((left,_top,width)=>{if(width>0)onChange(Math.max(5,Math.min(150,Math.round((x-left)/width*29)*5+5)));});};
 return <View ref={track} accessibilityRole="adjustable" accessibilityLabel={exploreCopy[locale].maxPrice} accessibilityValue={{min:5,max:150,now:value,text:`€${value}`}} accessibilityActions={[{name:'increment'},{name:'decrement'}]} onAccessibilityAction={event=>onChange(Math.max(5,Math.min(150,value+(event.nativeEvent.actionName==='increment'?5:-5))))} onStartShouldSetResponder={()=>true} onMoveShouldSetResponder={()=>true} onResponderGrant={move} onResponderMove={move} style={{height:48,justifyContent:'center',marginHorizontal:12}}><View style={{height:4,backgroundColor:colors.border,borderRadius:2}}><View style={{width:`${(value-5)/145*100}%`,height:4,backgroundColor:colors.accent,borderRadius:2}}/></View><View style={{position:'absolute',left:`${(value-5)/145*100}%`,marginLeft:-12,width:24,height:24,borderRadius:12,backgroundColor:colors.accent,borderWidth:3,borderColor:colors.surface}}/></View>;
}
