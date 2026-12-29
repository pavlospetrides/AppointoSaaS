'use client';
import {useEffect,useRef,useState} from 'react';
import type {ReceiptAppointment} from '@rantelio/domain';
import {bookingConfirmationLines,schedulePrintFeedback} from '@rantelio/domain';
import {StaticConfirmation} from './confirmation-static';
import s from './receipt-printer.module.css';
/** Presentation only: accepts no booking callbacks or transport. */
export default function ReceiptPrinter({appointment:a,locale}:{appointment:ReceiptAppointment;locale:'en'|'el'}){
 const paper=useRef<HTMLDivElement>(null),stop=useRef<()=>void>(()=>{}),drag=useRef<{id:number;x:number;y:number}|null>(null);
 const [phase,setPhase]=useState<'printing'|'printed'|'torn'>('printing'),[failed,setFailed]=useState(false),c=bookingConfirmationLines(a,locale);
 const el=locale==='el',status=phase==='printing'?(el?'\u0395\u03ba\u03c4\u03cd\u03c0\u03c9\u03c3\u03b7':'Printing'):phase==='printed'?(el?'\u03a4\u03c1\u03ac\u03b2\u03b7\u03be\u03b5':'Pull to tear'):(el?'\u0395\u03c5\u03c7\u03b1\u03c1\u03b9\u03c3\u03c4\u03bf\u03cd\u03bc\u03b5':'Thank you');
 useEffect(()=>{
  let disposed=false,feedback=()=>{},animation:Animation|undefined,watchdog:number|undefined;
  const element=paper.current,media=window.matchMedia('(prefers-reduced-motion: reduce)');
  const dispose=()=>{disposed=true;feedback();window.clearTimeout(watchdog);if(animation){animation.onfinish=null;animation.oncancel=null;animation.cancel();}if(element)element.style.transform='';document.removeEventListener('visibilitychange',hidden);window.removeEventListener('blur',blur);media.removeEventListener('change',motion);try{navigator.vibrate?.(0);}catch{/* Optional. */}};
  const finish=(failure=false)=>{if(disposed)return;dispose();setPhase('printed');if(failure)setFailed(true);};
  const hidden=()=>{if(document.visibilityState!=='visible')finish();},blur=()=>finish(),motion=()=>{if(media.matches)finish();};
  stop.current=dispose;
  if(media.matches||document.visibilityState!=='visible'){finish();return dispose;}
  if(!element?.animate){finish(true);return dispose;}
  document.addEventListener('visibilitychange',hidden);window.addEventListener('blur',blur);media.addEventListener('change',motion);
  try{
   const frames:Keyframe[]=[{transform:'translateY(-100%)',offset:0}];
   for(let i=1;i<=21;i++)frames.push({transform:`translateY(${(i/21-1)*100}%)`,offset:(i-.38)/21},{transform:`translateY(${(i/21-1)*100}%)`,offset:i/21});
   animation=element.animate(frames,{duration:2300,easing:'linear',fill:'both'});animation.onfinish=()=>finish();animation.oncancel=()=>finish(true);
   watchdog=window.setTimeout(()=>finish(true),3100);
   feedback=schedulePrintFeedback((fn,delay)=>window.setTimeout(fn,delay),id=>window.clearTimeout(id as number),()=>{try{if(!disposed&&navigator.userActivation?.hasBeenActive)navigator.vibrate?.(4);}catch{/* Optional. */}});
  }catch{finish(true);}
  return dispose;
 },[a.id]);
 function tear(){if(phase!=='printed')return;stop.current();drag.current=null;setPhase('torn');}
 const seed=[...a.reference].reduce((h,ch)=>(h*31+ch.charCodeAt(0))%9973,7);
 if(failed)return <StaticConfirmation appointment={a} locale={locale}/>;
 return <div className={`receipt-printer ${s.root}`} data-phase={phase}>
  <div className={s.housing}><div className={s.display}><div><small>{c.rows.at(-1)?.[0]}</small><div className={s.amount}>{c.rows.at(-1)?.[1]}</div></div><div className={s.status} role="status">{status}<span className={s.light} aria-hidden="true"/></div></div>
   <button type="button" className={s.button} disabled={phase!=='printed'} onClick={tear}>{phase==='printed'?c.tear:status}</button>
   <div className={s.slot} aria-hidden="true">{phase==='torn'&&<span className={s.stub}/>}</div>
  </div>
  <div className={s.window}><div ref={paper} className={s.paper} onPointerDown={e=>{if(phase!=='printed'||(e.pointerType==='mouse'&&e.button!==0))return;drag.current={id:e.pointerId,x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);}}
   onPointerMove={e=>{const d=drag.current;if(!d||d.id!==e.pointerId||phase!=='printed')return;const dy=e.clientY-d.y,dx=e.clientX-d.x;if(dy>74){e.currentTarget.style.transform='';tear();}else if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)e.currentTarget.style.transform=`translate(${dx*.03}px,${Math.max(0,dy)*.24}px) rotate(${Math.max(-2.4,Math.min(2.4,-dx*.014))}deg)`;}}
   onPointerUp={e=>{drag.current=null;e.currentTarget.style.transform='';}} onPointerCancel={e=>{drag.current=null;e.currentTarget.style.transform='';}}>
   <article className={s.sheet} aria-label={c.title}><h3>{c.business}</h3><p className={s.address}>{c.location}</p><dl className={s.rows}>{c.rows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><p>{c.pay}</p><p>{c.collected}</p>
    <svg className={s.barcode} viewBox="0 0 220 34" preserveAspectRatio="none" aria-hidden="true">{Array.from({length:55},(_,i)=><rect key={i} x={i*4} width={[1.3,2.6,1.3,3.2,0,2][(i*13+seed+(i*i%7))%6]} height="34" fill="#2a2926"/>)}</svg><p className={s.foot}>RANTELIO</p><p className={s.foot}>{c.notice}</p>
   </article></div>{phase!=='torn'&&<span className={s.shade} aria-hidden="true"/>}</div>
 </div>;
}
