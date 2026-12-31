'use client';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {loadAllSlots} from '@rantelio/api-client';
import {availabilityPageSchema,bookingInventorySchema} from '@rantelio/contracts';
import type {AvailabilityOffer,BookingInventory,BusinessAppointment} from '@rantelio/contracts';
import type {CalendarDraft} from '@rantelio/domain';
import {calendarRequest} from './transport';
import {cyprusTime,todayCyprus} from './copy';
import type {CalendarCopy} from './copy';
import type {Management} from './management';
export function ManagementBookingForm({businessId,userId,management:m,c,locale,appointment,initial,onClose}:{businessId:string;userId:string;management:Management;c:CalendarCopy;locale:string;appointment?:BusinessAppointment;initial?:CalendarDraft;onClose:()=>void}){
 const [inventory,setInventory]=useState<BookingInventory|null>(null),[location,setLocation]=useState(appointment?.locationId??''),[service,setService]=useState(appointment?.serviceId??''),[staff,setStaff]=useState(initial?.staffId??''),[date,setDate]=useState(initial?.date??todayCyprus()),[slots,setSlots]=useState<AvailabilityOffer[]>([]),[cursor,setCursor]=useState<string|null>(null),[selection,setSelection]=useState<{key:string;offer:AvailabilityOffer}|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState(false),[searchVersion,setSearchVersion]=useState(initial?1:0),[review,setReview]=useState(false);
 const requestedStart=initial?.startsAt;
 const identity={businessId,expectedActorId:userId};
 const searchKey=JSON.stringify([businessId,userId,date,location,service,staff,searchVersion,appointment?.id,appointment?.version]),currentSearch=useRef(searchKey),pagination=useRef<AbortController|null>(null);
 useLayoutEffect(()=>{currentSearch.current=searchKey;pagination.current?.abort();return()=>pagination.current?.abort();},[searchKey]);
 const selected=selection?.key===searchKey?selection.offer:null;
 useEffect(()=>{const controller=new AbortController();void calendarRequest({operation:'inventory',businessId,expectedActorId:userId},controller.signal).then(result=>{
  const value=bookingInventorySchema.parse(result);if(controller.signal.aborted)return;setInventory(value);if(!appointment){const option=value.options.find(o=>o.staffId===initial?.staffId)??value.options[0];setLocation(option?.locationId??'');setService(option?.serviceId??'');}
 }).catch(()=>{if(!controller.signal.aborted)setError(true);});return()=>controller.abort();},[businessId,userId,appointment,initial?.staffId]);
 useEffect(()=>{const controller=new AbortController();queueMicrotask(()=>{if(controller.signal.aborted)return;setSlots([]);setSelection(null);setReview(false);setCursor(null);setLoading(false);if(!searchVersion||!location||!service)return;setLoading(true);setError(false);
 const load=async(cursor:string|null)=>availabilityPageSchema.parse(await calendarRequest({operation:'search',businessId,expectedActorId:userId,query:{businessId,dateFrom:date,dateTo:date,locationId:location,serviceId:service,staffId:staff||null,limit:50,cursor},id:appointment?.id??null,version:appointment?.version??null},controller.signal));
 void (requestedStart?loadAllSlots(load).then(offers=>({offers,nextCursor:null})):load(null)).then(page=>{if(!controller.signal.aborted){setSlots(page.offers);setCursor(page.nextCursor);const match=page.offers.find(o=>requestedStart!==undefined&&Date.parse(o.startsAt)===Date.parse(requestedStart)&&(!staff||o.staffId===staff));if(match)setSelection({key:searchKey,offer:match});}}).catch(()=>{if(!controller.signal.aborted)setError(true);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});});return()=>controller.abort();},[businessId,userId,date,location,service,staff,searchVersion,appointment,requestedStart,searchKey]);
 async function more(){
  if(!cursor||loading)return;const key=searchKey,controller=new AbortController();pagination.current?.abort();pagination.current=controller;setLoading(true);
  try{
   const page=availabilityPageSchema.parse(await calendarRequest({operation:'search',...identity,query:{businessId,dateFrom:date,dateTo:date,locationId:location,serviceId:service,staffId:staff||null,limit:50,cursor},id:appointment?.id??null,version:appointment?.version??null},controller.signal));
   if(controller.signal.aborted||currentSearch.current!==key)return;
   setSlots(old=>Array.from(new Map([...old,...page.offers].map(o=>[`${o.startsAt}:${o.staffId}`,o])).values()));setCursor(page.nextCursor);
  }catch{if(!controller.signal.aborted&&currentSearch.current===key)setError(true);}
  finally{if(!controller.signal.aborted&&currentSearch.current===key)setLoading(false);}
 }
 const options=inventory?.options??[],locations=[...new Map(options.map(o=>[o.locationId,o])).values()],services=[...new Map(options.filter(o=>o.locationId===location).map(o=>[o.serviceId,o])).values()],people=[...new Map(options.filter(o=>o.locationId===location&&o.serviceId===service).map(o=>[o.staffId,o])).values()];
 const policy=appointment?.policy??inventory?.policy;
 const shown=staff?slots:[...new Map(slots.map(o=>[o.startsAt,o])).values()];
 return <section className="workspace-panel booking-form" aria-label={appointment?c.reschedule:c.newBooking}><div className="row spread"><h2>{appointment?c.reschedule:c.newBooking}</h2><button className="button secondary" onClick={onClose}>{c.close}</button></div>
 {initial?.startsAt&&<p>{c.starts}: {cyprusTime(initial.startsAt,locale)}</p>}
 {appointment&&<p>{appointment.serviceName} · {cyprusTime(appointment.startsAt,locale)} · €{(appointment.priceCents/100).toFixed(2)}</p>}
 <form className="settings-form" onSubmit={event=>{event.preventDefault();if(!selected||!review||m.blocked)return;const data=new FormData(event.currentTarget);const idempotencyKey=crypto.randomUUID();
 if(appointment)void m.submit({operation:'reschedule',payload:{id:appointment.id,expectedVersion:appointment.version,startsAt:selected.startsAt,staffId:selected.staffId,expectedPriceCents:appointment.priceCents,idempotencyKey}});
 else if(inventory)void m.submit({operation:'manual',payload:{locationId:location,serviceId:service,staffId:staff||null,startsAt:selected.startsAt,expectedPriceCents:selected.priceCents,expectedDurationMinutes:selected.durationMinutes,expectedServiceName:selected.serviceName,expectedPolicy:inventory.policy,contactName:String(data.get('name')??''),contactPhone:String(data.get('phone')??''),idempotencyKey}});
 }}><fieldset disabled={m.busy||m.blocked}><legend>{appointment?c.reschedule:c.newBooking}</legend>
 <label>{c.location}<select aria-label={c.location} value={location} disabled={Boolean(appointment)} onChange={e=>{setLocation(e.target.value);setService(options.find(o=>o.locationId===e.target.value)?.serviceId??'');setStaff('');}}>{locations.map(o=><option key={o.locationId} value={o.locationId}>{o.address}</option>)}</select></label>
 <label>{c.service}<select aria-label={c.service} value={service} disabled={Boolean(appointment)} onChange={e=>{setService(e.target.value);setStaff('');}}>{services.map(o=><option key={o.serviceId} value={o.serviceId}>{o.serviceName}</option>)}</select></label>
 <label>{c.staff}<select aria-label={c.staff} value={staff} onChange={e=>setStaff(e.target.value)}><option value="">{c.any}</option>{people.map(o=><option key={o.staffId} value={o.staffId}>{o.staffName}</option>)}</select></label>
 <label>{c.date}<input type="date" required value={date} onChange={e=>{if(e.target.value)setDate(e.target.value);}}/></label><button className="button secondary" type="button" onClick={()=>setSearchVersion(v=>v+1)} disabled={loading}>{c.selectSlot}</button>
 {loading&&<p role="status">{c.loading}</p>}{error&&<p role="alert">{c.error}</p>}{searchVersion>0&&!loading&&!error&&!shown.length&&<p>{c.noSlots}</p>}
 <div className="slot-grid">{shown.map(slot=><button type="button" className={`slot-button ${selected?.startsAt===slot.startsAt&&selected.staffId===slot.staffId?'selected':''}`} aria-pressed={selected?.startsAt===slot.startsAt&&selected.staffId===slot.staffId} key={`${slot.startsAt}:${slot.staffId}`} onClick={()=>{setSelection({key:searchKey,offer:slot});setReview(false);}}>{cyprusTime(slot.startsAt,locale)}{staff&&` · ${slot.staffPublicName}`}</button>)}</div>{cursor&&<button type="button" className="button secondary" disabled={loading} onClick={()=>void more()}>{c.more}</button>}
 {!appointment&&<><label>{c.name}<input name="name" autoComplete="off" required maxLength={120}/></label><label>{c.phone}<input name="phone" type="tel" autoComplete="off" required minLength={5} maxLength={32}/></label></>}
 {selected&&<section><h3>{c.review}</h3><p>{appointment?.serviceName??selected.serviceName} · {cyprusTime(selected.startsAt,locale)} — {cyprusTime(selected.endsAt,locale)} · {selected.durationMinutes} {c.minutes} · €{((appointment?.priceCents??selected.priceCents)/100).toFixed(2)} · {staff?selected.staffPublicName:c.any}</p><p>{c.terms} {policy&&`${c.cutoff}: ${policy.cancellationCutoffMinutes} ${c.minutes}`}</p><label className="row"><input type="checkbox" checked={review} onChange={e=>setReview(e.target.checked)}/>{c.confirm}</label><button className="button" disabled={!review||loading}>{m.busy?c.saving:c.confirm}</button></section>}
 </fieldset></form></section>;
}
