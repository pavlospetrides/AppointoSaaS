'use client';
import {useEffect,useRef,useState} from 'react';
import type {CustomerAppointment} from '@rantelio/contracts';
import {bookingConfirmationLines,schedulePrintFeedback} from '@rantelio/domain';
import {StaticConfirmation} from './confirmation';
/** Adapted from the supplied ReceiptPrinter: finite paper feed and optional tear. */
export default function ReceiptPrinter({appointment:a,locale}:{appointment:CustomerAppointment;locale:'en'|'el'}){
 const paper=useRef<HTMLDivElement>(null),controls=useRef<Animation|null>(null),stop=useRef<()=>void>(()=>{}),active=useRef(true),reduced=useRef(true),[phase,setPhase]=useState<'printing'|'printed'|'torn'>('printing'),c=bookingConfirmationLines(a,locale);
 useEffect(()=>{
  active.current=true;const element=paper.current,media=window.matchMedia('(prefers-reduced-motion: reduce)');reduced.current=media.matches;
  const vibrate=(duration:number)=>{try{if(!reduced.current&&document.visibilityState==='visible'&&navigator.userActivation?.hasBeenActive)navigator.vibrate?.(duration);}catch{/* Optional device feedback. */}};
  let feedback=()=>{};
  const dispose=()=>{feedback();controls.current?.cancel();controls.current=null;if(element)element.style.transform='none';document.removeEventListener('visibilitychange',hidden);media.removeEventListener('change',motion);try{navigator.vibrate?.(0);}catch{/* Unsupported device. */}};
  const finish=(success=false)=>{dispose();if(active.current){setPhase('printed');if(success)vibrate(12);}};
  const hidden=()=>{if(document.visibilityState!=='visible')finish();};
  const motion=()=>{reduced.current=media.matches;if(media.matches)finish();};
  stop.current=dispose;
  if(media.matches||document.visibilityState!=='visible'||!element?.animate){finish();return()=>{active.current=false;stop.current();};}
  document.addEventListener('visibilitychange',hidden);media.addEventListener('change',motion);
  // Stepwise motor feed, entirely transform-driven. No shaking/pulsing loop.
  const frames=Array.from({length:22},(_,index)=>({transform:`translateY(${(index/21-1)*100}%)`,offset:index/21}));
  let animation:Animation;try{animation=element.animate(frames,{duration:2300,easing:'linear',fill:'both'});}catch{finish();return()=>{active.current=false;stop.current();};}controls.current=animation;
  feedback=schedulePrintFeedback((fn,delay)=>window.setTimeout(fn,delay),id=>window.clearTimeout(id as number),()=>vibrate(4));
  animation.onfinish=()=>finish(true);animation.oncancel=null;
  return()=>{active.current=false;stop.current();};
 },[a.id]);
 function tear(){
  if(phase!=='printed')return;stop.current();setPhase('torn');const element=paper.current,media=window.matchMedia('(prefers-reduced-motion: reduce)');reduced.current=media.matches;
  if(media.matches||document.visibilityState!=='visible'||!element?.animate)return;
  const animation=element.animate([{transform:'translateY(0) rotate(0deg)'},{transform:'translateY(12px) rotate(-1.5deg)'},{transform:'translateY(6px) rotate(-.6deg)'}],{duration:320,easing:'ease-out'});controls.current=animation;
  const dispose=()=>{animation.onfinish=null;animation.cancel();controls.current=null;document.removeEventListener('visibilitychange',hidden);media.removeEventListener('change',motion);try{navigator.vibrate?.(0);}catch{/* Optional. */}};
  const hidden=()=>{if(document.visibilityState!=='visible')dispose();};const motion=()=>{if(media.matches)dispose();};stop.current=dispose;document.addEventListener('visibilitychange',hidden);media.addEventListener('change',motion);animation.onfinish=dispose;
  try{navigator.vibrate?.(18);}catch{/* Optional. */}
 }

 return <div className="receipt-printer" data-phase={phase}><div className="receipt-printer-body" aria-hidden="true"><strong>RANTELIO</strong><span>{phase==='printing'?(locale==='el'?'Εκτύπωση…':'Printing…'):'✓'}</span><div className="receipt-printer-slot"/></div><div className="receipt-paper-window"><div ref={paper}><StaticConfirmation appointment={a} locale={locale}/></div></div>{phase==='printed'&&<button type="button" className="button secondary" onClick={tear}>{c.tear}</button>}</div>;
}
