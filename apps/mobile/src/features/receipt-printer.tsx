import {useCallback,useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,AppState,PanResponder,Platform,View} from 'react-native';
import {useFocusEffect} from 'expo-router';
import * as Haptics from 'expo-haptics';
import type {ReceiptAppointment} from '@rantelio/domain';
import {bookingConfirmationLines,schedulePrintFeedback} from '@rantelio/domain';
import {PrinterHousing,ThermalPaper,printerStyles as styles} from './receipt-printer-view';
import {NativeStaticConfirmation} from './booking-confirmation-static';
const thermalFeed=(t:number)=>{const line=t*21,index=Math.floor(line);return Math.min(1,(index+Math.min(1,(line-index)/.62))/21);};
/** Native equivalent of the supplied printer, with a finite native-driver feed. */
export default function ReceiptPrinter({appointment:a,locale}:{appointment:ReceiptAppointment;locale:'en'|'el'}){
 const generation=useRef(0),[pull]=useState(()=>new Animated.Value(0));
 const [failed,setFailed]=useState(false),[feed]=useState(()=>new Animated.Value(1)),control=useRef<Animated.CompositeAnimation|null>(null),stop=useRef<()=>void>(()=>{}),active=useRef(true),reduced=useRef(true),reader=useRef(true),tearing=useRef(false),[height,setHeight]=useState(0),[phase,setPhase]=useState<'printing'|'printed'|'torn'>('printing'),c=bookingConfirmationLines(a,locale);
 const haptic=useCallback((kind:'pulse'|'success'|'tear')=>{if(!active.current||reduced.current||reader.current||AppState.currentState!=='active'||Platform.OS==='web')return;try{const task=kind==='success'?Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success):Haptics.impactAsync(kind==='tear'?Haptics.ImpactFeedbackStyle.Heavy:Haptics.ImpactFeedbackStyle.Light);void task.catch(()=>{});}catch{/* Unsupported device or haptics disabled by the OS. */}},[]);
 useFocusEffect(useCallback(()=>{active.current=true;return()=>{active.current=false;generation.current++;stop.current();setPhase('printed');};},[]));
 useEffect(()=>{
  if(!height||!active.current)return;let disposed=false,feedback=()=>{},listeners:{remove:()=>void}[]=[];
  const dispose=()=>{disposed=true;feedback();clearTimeout(watchdog);const animation=control.current;control.current=null;animation?.stop();feed.setValue(1);pull.setValue(0);listeners.forEach(listener=>listener.remove());listeners=[];};
  const finish=(success=false)=>{if(disposed)return;dispose();if(active.current){setPhase('printed');if(success)haptic('success');}};
  stop.current=dispose;
  const watchdog=setTimeout(()=>{if(!disposed){finish();setFailed(true);}},3100);
   listeners=[AppState.addEventListener('change',state=>{if(state!=='active')finish();}),AccessibilityInfo.addEventListener('reduceMotionChanged',value=>{reduced.current=value;if(value)finish();}),AccessibilityInfo.addEventListener('screenReaderChanged',value=>{reader.current=value;if(value)finish();})];
  void Promise.all([AccessibilityInfo.isReduceMotionEnabled(),AccessibilityInfo.isScreenReaderEnabled()]).then(([reduce,screenReader])=>{
   if(disposed||!active.current)return;reduced.current=reduce;reader.current=screenReader;
   if(reduce||screenReader||AppState.currentState!=='active'){finish();return;}
   feed.setValue(0);const animation=Animated.timing(feed,{toValue:1,duration:2300,easing:thermalFeed,useNativeDriver:true,isInteraction:false});control.current=animation;
   feedback=schedulePrintFeedback((fn,delay)=>setTimeout(fn,delay),id=>clearTimeout(id as ReturnType<typeof setTimeout>),()=>haptic('pulse'));
   animation.start(({finished})=>{if(!disposed){finish(finished);if(!finished)setFailed(true);}});
  }).catch(()=>{if(!disposed){finish();setFailed(true);}});
  return dispose;
 },[height,feed,pull,haptic,a.id]);
 const tear=useCallback(()=>{
  if(phase!=='printed'||!active.current||tearing.current)return;
  tearing.current=true;stop.current();setPhase('torn');
  const epoch=generation.current;
  void Promise.all([AccessibilityInfo.isReduceMotionEnabled(),AccessibilityInfo.isScreenReaderEnabled()]).then(([reduce,screenReader])=>{
   if(!active.current||generation.current!==epoch)return;
   reduced.current=reduce;reader.current=screenReader;haptic('tear');
  }).catch(()=>{});
 },[phase,haptic]);
 const release=useCallback(()=>pull.setValue(0),[pull]);
 const [pan,setPan]=useState<ReturnType<typeof PanResponder.create>|null>(null);
 useEffect(()=>{setPan(PanResponder.create({
  onMoveShouldSetPanResponder:(_event,g)=>phase==='printed'&&!reader.current&&g.dy>8&&Math.abs(g.dy)>Math.abs(g.dx),
  onPanResponderMove:(_event,g)=>{if(g.dy>74){release();tear();}else if(!reduced.current)pull.setValue(Math.max(0,g.dy)*.24);},
  onPanResponderRelease:release,onPanResponderTerminate:release,
 }));},[phase,pull,release,tear]);
 if(failed)return <NativeStaticConfirmation appointment={a} locale={locale}/>;
 return <View testID="confirmation-printer" style={styles.root}><PrinterHousing phase={phase} locale={locale} price={c.rows.at(-1)?.[1]??''} tear={tear}/><View style={styles.window}><Animated.View {...pan?.panHandlers} testID="confirmation-paper" onLayout={event=>{const next=Math.round(event.nativeEvent.layout.height);if(!height&&next)setHeight(next);}} style={[styles.moving,{transform:[{translateY:Animated.add(feed.interpolate({inputRange:[0,1],outputRange:[-height,0],extrapolate:'extend'}),pull)},{translateY:phase==='torn'?30:0},{rotate:phase==='torn'?'-2.2deg':'0deg'}]}]}><ThermalPaper appointment={a} locale={locale} torn={phase==='torn'}/></Animated.View></View></View>;
}
