import type {ReactNode} from 'react';
import {useEffect} from 'react';
import {Pressable,View} from 'react-native';
import {profileTokens as p} from '@rantelio/design-tokens';
import {profileCopy} from '@rantelio/i18n';
import {usePreview} from '../lib/preview-context';

export function ServiceSheetFrame({children,onDismiss,label,testID='service-details-dialog',returnFocusId}:{children:ReactNode;onDismiss:()=>void;label?:string;testID?:string;returnFocusId?:string}){
  const {colors,locale}=usePreview();
  useEffect(()=>{
    const previous=(returnFocusId?document.getElementById(returnFocusId):null)??(document.activeElement instanceof HTMLElement?document.activeElement:null);
    const root=document.querySelector<HTMLElement>(`[data-testid="${testID}"]`);
    const focusable=()=>Array.from(root?.querySelectorAll<HTMLElement>('button,a[href],input,select,[role="button"],[tabindex="0"]')??[]).filter(el=>el.getAttribute('aria-disabled')!=='true'&&!el.hasAttribute('disabled')&&el.offsetParent!==null);
    const frame=requestAnimationFrame(()=>focusable()[0]?.focus());
    const handle=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){event.preventDefault();onDismiss();}
      if(event.key!=='Tab')return;
      const items=focusable();if(!items.length){event.preventDefault();return;}
      const first=items[0]!,last=items.at(-1)!;
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    };
    document.addEventListener('keydown',handle);
    // The parent screen is still inert during unmount cleanup. Restore only
    // after navigation removes that inert boundary in the following frame.
    return()=>{cancelAnimationFrame(frame);document.removeEventListener('keydown',handle);requestAnimationFrame(()=>{const target=(returnFocusId?document.getElementById(returnFocusId):null)??previous;if(target?.isConnected)target.focus();});};
  },[onDismiss,testID,returnFocusId]);
  return <View style={{flex:1,justifyContent:'flex-end',alignItems:'center',backgroundColor:p.scrim,paddingTop:p.section}}>
    <Pressable accessibilityRole="button" accessibilityLabel={profileCopy[locale].close} onPress={onDismiss} style={{position:'absolute',top:0,bottom:0,left:0,right:0}}/>
    <View testID={testID} role="dialog" aria-modal aria-label={label??profileCopy[locale].details} style={{width:'100%',maxWidth:560,maxHeight:'90%',backgroundColor:colors.surface,borderTopLeftRadius:p.radius,borderTopRightRadius:p.radius,overflow:'hidden'}}>{children}</View>
  </View>;
}
