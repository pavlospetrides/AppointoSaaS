import {createContext,use,useCallback,useEffect,useImperativeHandle,useRef,useState} from 'react';
import type {ComponentRef,ReactNode,Ref} from 'react';
import {Keyboard,KeyboardAvoidingView,Platform,ScrollView,TextInput} from 'react-native';
import type {ScrollViewProps,TextInputProps} from 'react-native';
type Target={measureInWindow:(callback:(x:number,y:number,width:number,height:number)=>void)=>void};
type Focus={focus:(target:Target|null)=>void;ensure:()=>void};
const Context=createContext<Focus|null>(null);
/** Use one avoidance owner. Android's resized viewport is measured rather than padded again. */
export function KeyboardForm({children,footer,scrollRef,...props}:ScrollViewProps&{children:ReactNode;footer?:ReactNode;scrollRef?:Ref<ComponentRef<typeof ScrollView>>}){
 const scroll=useRef<ComponentRef<typeof ScrollView>>(null),focused=useRef<Target|null>(null),offset=useRef(0),keyboardTop=useRef(Number.POSITIVE_INFINITY),frame=useRef<ReturnType<typeof requestAnimationFrame>|null>(null),[top,setTop]=useState(0);
 useImperativeHandle(scrollRef,()=>scroll.current!);
 const ensure=useCallback(()=>{
  if(frame.current!==null)cancelAnimationFrame(frame.current);
  frame.current=requestAnimationFrame(()=>{frame.current=null;const input=focused.current,list=scroll.current;if(!input||!list)return;
   list.measureInWindow((_x,y,_w,height)=>{input.measureInWindow((_ix,iy,_iw,ih)=>{
    if(focused.current!==input||scroll.current!==list)return;const bottom=Math.min(y+height,keyboardTop.current)-48;
    const change=iy+ih>bottom?iy+ih-bottom:iy<y+12?iy-y-12:0;
    if(change)list.scrollTo({y:Math.max(0,offset.current+change),animated:false});
   });});
  });
 },[]);
 useEffect(()=>{
  const show=Keyboard.addListener(Platform.OS==='ios'?'keyboardWillChangeFrame':'keyboardDidShow',event=>{keyboardTop.current=event.endCoordinates.screenY;ensure();});
  const shown=Keyboard.addListener('keyboardDidShow',ensure),hide=Keyboard.addListener('keyboardDidHide',()=>{keyboardTop.current=Number.POSITIVE_INFINITY;});
  return()=>{show.remove();shown.remove();hide.remove();if(frame.current!==null)cancelAnimationFrame(frame.current);};
 },[ensure]);
 return <Context value={{focus:target=>{focused.current=target;ensure();},ensure}}><KeyboardAvoidingView testID="keyboard-form" enabled={Platform.OS==='ios'} behavior="padding" keyboardVerticalOffset={top} style={{flex:1}} onLayout={()=>{scroll.current?.measureInWindow((_x,y)=>setTop(y));ensure();}}><ScrollView {...props} ref={scroll} style={[{flex:1},props.style]} automaticallyAdjustKeyboardInsets={false} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS==='ios'?'interactive':'on-drag'} scrollEventThrottle={16} onScroll={event=>{offset.current=event.nativeEvent.contentOffset.y;props.onScroll?.(event);}} onLayout={event=>{props.onLayout?.(event);ensure();}} onContentSizeChange={(w,h)=>{props.onContentSizeChange?.(w,h);ensure();}}>{children}</ScrollView>{footer}</KeyboardAvoidingView></Context>;
}
/** Shared by both Field families and custom search inputs; preserves caller refs/events. */
export function KeyboardInput({ref,onFocus,onBlur,onSelectionChange,onContentSizeChange,...props}:TextInputProps&{ref?:Ref<ComponentRef<typeof TextInput>>}){
 const input=useRef<ComponentRef<typeof TextInput>>(null),form=use(Context);useImperativeHandle(ref,()=>input.current!);
 return <TextInput {...props} ref={input} onFocus={event=>{form?.focus(input.current);onFocus?.(event);}} onBlur={event=>{form?.focus(null);onBlur?.(event);}} onSelectionChange={event=>{form?.ensure();onSelectionChange?.(event);}} onContentSizeChange={event=>{form?.ensure();onContentSizeChange?.(event);}}/>;
}
