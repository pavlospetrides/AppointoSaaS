import {useCallback,useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,AppState,Easing,Platform,View} from 'react-native';
import {useFocusEffect} from 'expo-router';
import * as Haptics from 'expo-haptics';
import type {CustomerAppointment} from '@rantelio/contracts';
import {bookingConfirmationLines,schedulePrintFeedback} from '@rantelio/domain';
import {Action,Label} from '../components/ui';
import {usePreview} from '../lib/preview-context';
import {NativeStaticConfirmation} from './booking-confirmation';
/** Native equivalent of the supplied printer, with a finite native-driver feed. */
export default function ReceiptPrinter({appointment:a,locale}:{appointment:CustomerAppointment;locale:'en'|'el'}){
 const {colors}=usePreview(),[feed]=useState(()=>new Animated.Value(1)),control=useRef<Animated.CompositeAnimation|null>(null),stop=useRef<()=>void>(()=>{}),active=useRef(true),reduced=useRef(true),reader=useRef(true),tearing=useRef(false),[height,setHeight]=useState(0),[phase,setPhase]=useState<'printing'|'printed'|'torn'>('printing'),c=bookingConfirmationLines(a,locale);
 const haptic=useCallback((kind:'pulse'|'success'|'tear')=>{if(!active.current||reduced.current||reader.current||AppState.currentState!=='active'||Platform.OS==='web')return;try{const task=kind==='success'?Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success):Haptics.impactAsync(kind==='tear'?Haptics.ImpactFeedbackStyle.Heavy:Haptics.ImpactFeedbackStyle.Light);void task.catch(()=>{});}catch{/* Unsupported device or haptics disabled by the OS. */}},[]);
 useFocusEffect(useCallback(()=>{active.current=true;return()=>{active.current=false;stop.current();setPhase('printed');};},[]));
 useEffect(()=>{
  if(!height)return;let disposed=false,feedback=()=>{},listeners:{remove:()=>void}[]=[];
  const dispose=()=>{disposed=true;feedback();control.current?.stop();control.current=null;feed.setValue(1);listeners.forEach(listener=>listener.remove());listeners=[];};
  const finish=(success=false)=>{dispose();if(active.current){setPhase('printed');if(success)haptic('success');}};
  stop.current=dispose;
  void Promise.all([AccessibilityInfo.isReduceMotionEnabled(),AccessibilityInfo.isScreenReaderEnabled()]).then(([reduce,screenReader])=>{
   if(disposed||!active.current)return;reduced.current=reduce;reader.current=screenReader;
   if(reduce||screenReader||AppState.currentState!=='active'){finish();return;}
   listeners=[AppState.addEventListener('change',state=>{if(state!=='active')finish();}),AccessibilityInfo.addEventListener('reduceMotionChanged',value=>{reduced.current=value;if(value)finish();}),AccessibilityInfo.addEventListener('screenReaderChanged',value=>{reader.current=value;if(value)finish();})];
   feed.setValue(0);const animation=Animated.timing(feed,{toValue:1,duration:2300,easing:Easing.linear,useNativeDriver:true,isInteraction:false});control.current=animation;
   feedback=schedulePrintFeedback((fn,delay)=>setTimeout(fn,delay),id=>clearTimeout(id as ReturnType<typeof setTimeout>),()=>haptic('pulse'));
   animation.start(({finished})=>{if(finished&&!disposed)finish(true);});
  }).catch(()=>finish());
  return dispose;
 },[height,feed,haptic]);
 const tear=async()=>{
  if(phase!=='printed'||!active.current||tearing.current)return;tearing.current=true;stop.current();setPhase('torn');
  try{const [reduce,screenReader]=await Promise.all([AccessibilityInfo.isReduceMotionEnabled(),AccessibilityInfo.isScreenReaderEnabled()]);reduced.current=reduce;reader.current=screenReader;}catch{reduced.current=true;}
  if(!active.current||reduced.current||reader.current||AppState.currentState!=='active')return;haptic('tear');feed.setValue(1);
  const animation=Animated.timing(feed,{toValue:1.015,duration:300,easing:Easing.out(Easing.cubic),useNativeDriver:true,isInteraction:false});control.current=animation;
  const listener=AppState.addEventListener('change',state=>{if(state!=='active')stop.current();}),motion=AccessibilityInfo.addEventListener('reduceMotionChanged',value=>{if(value)stop.current();});
  const dispose=()=>{control.current?.stop();control.current=null;feed.setValue(1);listener.remove();motion.remove();};stop.current=dispose;animation.start(()=>{listener.remove();motion.remove();control.current=null;});
 };

 return <View style={{gap:14}}><View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{zIndex:1,minHeight:90,padding:20,borderRadius:22,backgroundColor:colors.accent,justifyContent:'center',gap:6}}><Label style={{color:colors.background,fontWeight:'700'}}>RANTELIO</Label><Label style={{color:colors.background}}>{phase==='printing'?(locale==='el'?'Εκτύπωση…':'Printing…'):'✓'}</Label><View style={{height:8,borderRadius:5,backgroundColor:colors.text}}/></View><View style={{overflow:'hidden'}}><Animated.View testID="confirmation-paper" onLayout={event=>{const next=Math.round(event.nativeEvent.layout.height);if(!height&&next)setHeight(next);}} style={{transform:[{translateY:feed.interpolate({inputRange:[0,1],outputRange:[-height,0],extrapolate:'extend'})}]}}><NativeStaticConfirmation appointment={a} locale={locale}/></Animated.View></View>{phase==='printed'&&<Action title={c.tear} secondary onPress={()=>void tear()}/>}</View>;
}
