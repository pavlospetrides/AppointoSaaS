import {lazy,Suspense,useEffect,useRef,useState} from 'react';
import type {CustomerAppointment} from '@rantelio/contracts';
import {claimBookingPrint} from '@rantelio/api-client';
import {bookingConfirmationLines} from '@rantelio/domain';
import {Action,Label,Panel} from '../components/ui';
import {bookingStorage} from '../lib/booking-client';
const ReceiptPrinter=lazy(()=>import('./receipt-printer').catch(()=>({default:NativeStaticConfirmation})));
export function NativeBookingConfirmation({appointment:a,actor,locale}:{appointment:CustomerAppointment;actor:string;locale:'en'|'el'}){
 const scope=`${actor}:${a.id}`,pending=useRef<{scope:string;task:Promise<boolean>}|null>(null),[play,setPlay]=useState(''),c=bookingConfirmationLines(a,locale);
 useEffect(()=>{let active=true;if(!pending.current||pending.current.scope!==scope)pending.current={scope,task:claimBookingPrint(bookingStorage,actor,a.id)};void pending.current.task.then(allowed=>{if(active&&allowed)setPlay(scope);});return()=>{active=false;};},[scope,actor,a.id]);
 return <><Label kind="title">{c.title}</Label>{play===scope?<Suspense fallback={<NativeStaticConfirmation appointment={a} locale={locale}/>}><ReceiptPrinter appointment={a} locale={locale}/></Suspense>:<NativeStaticConfirmation appointment={a} locale={locale}/>}<Action title={c.appointments} href="/appointments"/><Action title={c.home} href="/" dismissTo secondary/></>;
}
export function NativeStaticConfirmation({appointment:a,locale}:{appointment:CustomerAppointment;locale:'en'|'el'}){
 const c=bookingConfirmationLines(a,locale);
 return <Panel><Label style={{letterSpacing:3,textAlign:'center',fontWeight:'700'}}>RANTELIO</Label><Label kind="title">{c.business}</Label><Label>{c.location}</Label>{c.rows.map(([label,value])=><Panel key={label} style={{padding:8,borderWidth:0}}><Label kind="small">{label}</Label><Label selectable>{value}</Label></Panel>)}<Label style={{fontWeight:'700'}}>{c.pay}</Label><Label>{c.collected}</Label><Label kind="small">{c.notice}</Label></Panel>;
}
