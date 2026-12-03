'use client';
import {useEffect,useState} from 'react';
import Image from 'next/image';
import {canonicalBookingUrl} from '@rantelio/api-client';
import type {CalendarCopy} from './copy';
export function BookingShare({slug,published,c}:{slug:string;published:boolean;c:CalendarCopy}){
 const [qr,setQr]=useState(''),[message,setMessage]=useState(''),[browserOrigin,setBrowserOrigin]=useState<string|null>(null);
 useEffect(()=>{queueMicrotask(()=>setBrowserOrigin(window.location.origin));},[]);
 const configured=process.env.NEXT_PUBLIC_SITE_URL;
 const origin=configured??(process.env.NODE_ENV==='development'?'http://localhost:3000':null);
 const url=browserOrigin?canonicalBookingUrl(origin,slug,browserOrigin):null;
 const development=url?['localhost','127.0.0.1','[::1]'].includes(new URL(url).hostname):false;
 useEffect(()=>{let active=true;if(published&&url)void import('qrcode').then(module=>module.toDataURL(url,{width:256,margin:4,errorCorrectionLevel:'M'})).then(data=>{if(active)setQr(data);}).catch(()=>{if(active)setMessage(c.error);});return()=>{active=false;};},[url,published,c.error]);
 if(!published)return <p>{c.notPublished}</p>;
 if(!browserOrigin)return <p role="status">{c.loading}</p>;
 if(!url)return <p role="alert">{c.error}</p>;
 return <details className="workspace-panel"><summary>{c.share}</summary>{development&&<p>{c.development}</p>}<a href={url}>{url}</a><div className="row wrap"><button className="button secondary" onClick={()=>void navigator.clipboard.writeText(url).then(()=>setMessage(c.copy)).catch(()=>setMessage(c.error))}>{c.copy}</button><button className="button secondary" onClick={()=>{if(navigator.share)void navigator.share({url}).catch(()=>setMessage(c.error));else void navigator.clipboard.writeText(url).catch(()=>setMessage(c.error));}}>{c.nativeShare}</button></div>{qr&&<><Image src={qr} unoptimized width={256} height={256} alt={c.share}/><a className="button secondary" href={qr} download="rantelio-booking.png">{c.download}</a></>}{message&&<p role="status">{message}</p>}</details>;
}
