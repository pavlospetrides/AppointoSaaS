import {useEffect,useRef,useState} from 'react';
import {Modal,Platform,View} from 'react-native';
import {DateTimePicker} from '@expo/ui/community/datetime-picker';
import {Action,Label,Panel} from './ui';
import {usePreview} from '../lib/preview-context';
export function SetupPicker({label,value,onChange,mode='time',disabled=false,compact=false}:{label:string;value:string;onChange:(value:string)=>void;mode?:'time'|'date';disabled?:boolean;compact?:boolean}){
 const {theme,locale,colors}=usePreview();
 const alive=useRef(true);useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const [open,setOpen]=useState(false);const date=mode==='date'?new Date(`${value||'2026-01-01'}T12:00:00`):new Date(`2026-01-15T${value==='24:00'?'00:00':value||'09:00'}:00`);
 const picker=<><DateTimePicker themeVariant={theme} locale={locale} accentColor={colors.accent} disabled={disabled} value={date} mode={mode} display={Platform.OS==='ios'?'spinner':'default'} is24Hour onDismiss={()=>setOpen(false)} onValueChange={(_,next)=>{if(!alive.current||disabled)return;const pad=(n:number)=>String(n).padStart(2,'0');onChange(mode==='date'?`${next.getFullYear()}-${pad(next.getMonth()+1)}-${pad(next.getDate())}`:`${pad(next.getHours())}:${pad(next.getMinutes())}`);if(Platform.OS==='android')setOpen(false);}}/>{Platform.OS==='ios'&&<Action title="OK" onPress={()=>setOpen(false)}/>}</>;
 return <Panel><Label kind="small">{label}</Label><Action accessibilityLabel={compact?`${label}: ${value||'—'}`:undefined} title={compact?value||'—':`${label}: ${value||'—'}`} secondary disabled={disabled} onPress={()=>setOpen(v=>!v)}/>{open&&(compact&&Platform.OS==='ios'?<Modal transparent animationType="slide" onRequestClose={()=>setOpen(false)}><View style={{flex:1,justifyContent:'center',padding:20}}><Panel><Label>{label}</Label>{picker}</Panel></View></Modal>:picker)}</Panel>;
}
