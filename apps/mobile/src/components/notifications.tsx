import {useEffect,useState,type ReactNode} from 'react';
import {AccessibilityInfo,Animated,Platform,Pressable,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {usePathname} from 'expo-router';
import {NotificationProvider,type NotificationItem} from '@rantelio/api-client/feedback-react';
import {notificationCopy} from '@rantelio/api-client/feedback';
import {useAuth} from '../lib/auth-context';
import {usePreview} from '../lib/preview-context';
export function AppNotifications({children}:{children:ReactNode}){
 const {access}=useAuth(),route=usePathname();
 return <NotificationProvider actor={access?.profile.id} route={route} render={(item,dismiss)=>
   <SuccessToast item={item} dismiss={dismiss}/>}>{children}</NotificationProvider>;
}
export function SuccessToast({item,dismiss}:{item:NotificationItem|null;dismiss:()=>void}){
 const {locale,colors}=usePreview(),c=notificationCopy[locale],insets=useSafeAreaInsets(),[opacity]=useState(()=>new Animated.Value(1)),[reduced,setReduced]=useState(true);
 useEffect(()=>{let active=true;void AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(active)setReduced(value);},()=>{});const listener=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);return()=>{active=false;listener.remove();};},[]);
 useEffect(()=>{if(!item)return;opacity.stopAnimation();opacity.setValue(1);if(reduced)return;opacity.setValue(0);const animation=Animated.timing(opacity,{toValue:1,duration:160,useNativeDriver:Platform.OS!=='web'});animation.start();return()=>animation.stop();},[item,opacity,reduced]);
 useEffect(()=>{if(!item||Platform.OS==='web')return;const text=c[item.code];if(Platform.OS==='ios'&&AccessibilityInfo.announceForAccessibilityWithOptions)AccessibilityInfo.announceForAccessibilityWithOptions(text,{queue:true});else AccessibilityInfo.announceForAccessibility(text);},[item,c]);
 if(!item)return null;
 const tint=item.kind==='success'?colors.accent:colors.danger;
 return <View pointerEvents="box-none" style={{position:'absolute',top:insets.top+12,left:16,right:16,zIndex:10000,alignItems:'center'}}>
   <Animated.View pointerEvents="box-none" accessibilityLiveRegion={Platform.OS==='web'?'polite':undefined} style={{opacity,transform:reduced?[]:[{translateY:opacity.interpolate({inputRange:[0,1],outputRange:[-6,0]})}],width:'100%',maxWidth:440,backgroundColor:colors.surface,borderColor:tint,borderWidth:1,borderRadius:14,flexDirection:'row',alignItems:'center',paddingLeft:14,elevation:8}}>
   <Text pointerEvents="none" accessible={false} style={{color:tint,fontSize:18,marginRight:10}}>{item.kind==='success'?'✓':'!'}</Text>
   <Text pointerEvents="none" accessibilityRole="text" style={{color:colors.text,fontSize:14,lineHeight:20,fontWeight:'600',flex:1,paddingVertical:12}}>{c[item.code]}</Text>{item.onRetry&&<Pressable accessibilityRole="button" accessibilityLabel={c.retry} onPress={()=>{dismiss();item.onRetry?.();}} style={{minWidth:44,minHeight:44,paddingHorizontal:8,justifyContent:'center'}}>
   <Text style={{color:colors.text}}>{c.retry}</Text>
   </Pressable>}<Pressable accessibilityRole="button" accessibilityLabel={c.dismiss} onPress={dismiss} style={{width:44,minHeight:44,alignItems:'center',justifyContent:'center'}}>
   <Text style={{color:colors.text,fontSize:22}}>×</Text>
   </Pressable>
   </Animated.View>
   </View>;
}
