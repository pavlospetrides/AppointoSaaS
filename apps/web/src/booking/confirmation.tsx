'use client';
import {lazy,Suspense,useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import type {CustomerAppointment} from '@rantelio/contracts';
import {claimBookingPrint} from '@rantelio/api-client';
import {bookingConfirmationLines} from '@rantelio/domain';
import {bookingStorage} from './transport';
const ReceiptPrinter=lazy(()=>import('./receipt-printer').catch(()=>({default:StaticConfirmation})));
export function BookingConfirmationReceipt({appointment:a,actor,locale}:{appointment:CustomerAppointment;actor:string;locale:'en'|'el'}){
 const scope=`${actor}:${a.id}`,pending=useRef<{scope:string;task:Promise<boolean>}|null>(null),[play,setPlay]=useState(''),c=bookingConfirmationLines(a,locale);
 useEffect(()=>{let active=true;if(!pending.current||pending.current.scope!==scope)pending.current={scope,task:claimBookingPrint(bookingStorage,actor,a.id)};void pending.current.task.then(allowed=>{if(active&&allowed)setPlay(scope);});return()=>{active=false;};},[scope,actor,a.id]);
 return <section className="booking-confirmation"><h2>{c.title}</h2>{play===scope?<Suspense fallback={<StaticConfirmation appointment={a} locale={locale}/>}><ReceiptPrinter appointment={a} locale={locale}/></Suspense>:<StaticConfirmation appointment={a} locale={locale}/>}<div className="row wrap"><Link className="button" href="/appointments">{c.appointments}</Link><Link className="button secondary" href="/">{c.home}</Link></div></section>;
}
export function StaticConfirmation({appointment:a,locale}:{appointment:CustomerAppointment;locale:'en'|'el'}){
 const c=bookingConfirmationLines(a,locale);
 return <article className="confirmation-paper"><strong className="confirmation-wordmark">RANTELIO</strong><h3>{c.business}</h3><p>{c.location}</p><dl>{c.rows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><p><strong>{c.pay}</strong></p><p>{c.collected}</p><p className="small">{c.notice}</p></article>;
}
