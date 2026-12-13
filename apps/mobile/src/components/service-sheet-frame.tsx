import type {ReactNode} from 'react';
import {View} from 'react-native';
import {usePreview} from '../lib/preview-context';
export function ServiceSheetFrame({children,onDismiss}:{children:ReactNode;onDismiss:()=>void;label?:string;testID?:string;returnFocusId?:string}){
  const {colors}=usePreview();
  return <View style={{flex:1,backgroundColor:colors.surface}} accessibilityViewIsModal onAccessibilityEscape={onDismiss}>{children}</View>;
}
