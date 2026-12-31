'use client';
import {Component,lazy,Suspense,useEffect,useRef,useState,type ReactNode} from 'react';
import Link from 'next/link';
import type {ReceiptAppointment} from '@rantelio/domain';
import {StaticConfirmation} from './confirmation-static';
export {StaticConfirmation} from './confirmation-static';
import {claimBookingPrint,claimManagementBookingPrint} from '@rantelio/api-client';
import {bookingConfirmationLines,bookingConfirmationDestination} from '@rantelio/domain';
import {bookingStorage} from './transport';
const ReceiptPrinter=lazy(()=>import('./receipt-printer').catch(()=>({default:StaticConfirmation})));
export function BookingConfirmationReceipt({appointment:a,actor,locale,businessId,onReturn}:{appointment:ReceiptAppointment;actor:string;businessId?:string;onReturn?:()=>void;locale:'en'|'el'}){
 const scope=`${actor}:${businessId??'customer'}:${a.id}`,pending=useRef<{scope:string;task:Promise<boolean>}|null>(null),[play,setPlay]=useState(''),c=bookingConfirmationLines(a,locale);
 useEffect(()=>{let active=true;if(!pending.current||pending.current.scope!==scope)pending.current={scope,task:businessId?claimManagementBookingPrint(bookingStorage,actor,businessId,{id:a.id,businessId:a.businessId,status:a.status,source:a.source,version:a.version}):claimBookingPrint(bookingStorage,actor,a.id)};const timeout=setTimeout(()=>{active=false;},5000);void pending.current.task.then(allowed=>{if(active&&allowed)setPlay(scope);}).catch(()=>{}).finally(()=>clearTimeout(timeout));return()=>{active=false;clearTimeout(timeout);};},[scope,actor,a.id,a.businessId,a.status,a.source,a.version,businessId]);
 return <section className="booking-confirmation"><h2>{c.title}</h2>{play===scope?<PrinterBoundary key={scope} fallback={<StaticConfirmation appointment={a} locale={locale}/>}><Suspense fallback={<StaticConfirmation appointment={a} locale={locale}/>}><ReceiptPrinter appointment={a} locale={locale}/></Suspense></PrinterBoundary>:<StaticConfirmation appointment={a} locale={locale}/>}<div className="row wrap">{onReturn?<button className="button" onClick={onReturn}>{businessId?(locale==='el'?'\u0395\u03c0\u03b9\u03c3\u03c4\u03c1\u03bf\u03c6\u03ae \u03c3\u03c4\u03bf \u03b7\u03bc\u03b5\u03c1\u03bf\u03bb\u03cc\u03b3\u03b9\u03bf':'Return to business calendar'):c.appointments}</button>:<Link className="button" href={bookingConfirmationDestination(businessId?{kind:'business',businessId}:{kind:'customer'},'web')}>{businessId?(locale==='el'?'\u0395\u03c0\u03b9\u03c3\u03c4\u03c1\u03bf\u03c6\u03ae \u03c3\u03c4\u03bf \u03b7\u03bc\u03b5\u03c1\u03bf\u03bb\u03cc\u03b3\u03b9\u03bf':'Return to business calendar'):c.appointments}</Link>}{!businessId&&<Link className="button secondary" href="/">{c.home}</Link>}</div></section>;
}
/** Lazy-load and render failures both retain readable authoritative details. */
class PrinterBoundary extends Component<{children:ReactNode;fallback:ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?this.props.fallback:this.props.children;}
}
