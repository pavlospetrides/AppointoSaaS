import {createElement} from 'react';
import {exploreCopy} from '@rantelio/i18n';
import {usePreview} from '../lib/preview-context';
/** Platform range input provides keyboard and assistive-technology semantics on web. */
export function PriceSlider({value,onChange}:{value:number;onChange:(value:number)=>void}){const {colors,locale}=usePreview();return createElement('input',{type:'range',min:5,max:150,step:5,value,'aria-label':exploreCopy[locale].maxPrice,onChange:(event:React.ChangeEvent<HTMLInputElement>)=>onChange(Number(event.target.value)),style:{width:'100%',minHeight:48,accentColor:colors.accent,cursor:'pointer'}});}
