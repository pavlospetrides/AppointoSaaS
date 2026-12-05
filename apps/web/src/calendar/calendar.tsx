'use client';
import {useSearchParams} from 'next/navigation';
import {notificationCopy} from '@rantelio/i18n';
import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {ReactNode} from 'react';
import Link from 'next/link';
import {businessCalendarPageSchema,businessAppointmentDetailSchema,businessCustomerPageSchema,operationalWorkspaceSchema} from '@rantelio/contracts';
import type {BusinessAppointment,BusinessCalendarPage,BusinessAppointmentDetail,BusinessCustomerPage,OperationalWorkspace} from '@rantelio/contracts';
import {calendarDates,calendarWindow,calendarSegments,shiftCalendarDate} from '@rantelio/domain';
import {BookingError} from '@rantelio/api-client';
import {useAuth} from '../auth/client';
import {usePreview} from '../components/preview-context';
import {Header,Footer} from '../components/ui';
import {ExceptionsEditor} from '../operations/exceptions-editor';
import {operationCopy} from '../operations/copy';
import {calendarCopy,cyprusTime,cyprusClock,todayCyprus} from './copy';
import type {CalendarCopy} from './copy';
import {calendarRequest} from './transport';
import {useManagement,ManagementRecoveryPanel} from './management';
import type {Management} from './management';
import {ManagementBookingForm} from './booking-form';
import {BookingShare} from './share';
export function CalendarAccess({children}:{children:ReactNode}){const {t}=usePreview();return <details className="calendar-access"><summary>{t.authAccount}</summary>{children}</details>;}

export function BusinessCalendar({businessId,view='calendar'}:{businessId:string;view?:'calendar'|'overview'|'customers'}){
 const {access,refresh:refreshAuth}=useAuth(),{locale,t}=usePreview(),c=calendarCopy[locale];
 const userId=access?.profile.id??null,allowed=access?.memberships.find(m=>m.businessId===businessId)?.role;
 const notificationAppointment=useSearchParams().get('appointment');
 const manager=allowed==='owner'||allowed==='manager';
 const [date,setDate]=useState(todayCyprus),[mode,setMode]=useState<'day'|'week'|'agenda'>('day'),[location,setLocation]=useState(''),[staff,setStaff]=useState(''),[service,setService]=useState(''),[status,setStatus]=useState(''),[offset,setOffset]=useState(0),[revision,setRevision]=useState(0);
 const [stored,setStored]=useState<{key:string;page:BusinessCalendarPage;workspace:OperationalWorkspace}|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[selected,setSelected]=useState<string|null>(notificationAppointment&&/^[a-f0-9-]{36}$/.test(notificationAppointment)?notificationAppointment:null),[form,setForm]=useState<'manual'|'block'|null>(null);
 const dates=calendarDates(view==='overview'?todayCyprus():date,view==='overview'?'day':mode),first=dates[0]!,last=dates.at(-1)!;
 const key=JSON.stringify([businessId,userId,allowed,first,last,location,staff,service,status,offset]),current=useRef(key);useLayoutEffect(()=>{current.current=key;},[key]);
 const refresh=useCallback(()=>setRevision(v=>v+1),[setRevision]);
 const committed=useCallback(()=>{setRevision(v=>v+1);setForm(null);},[setRevision,setForm]);
 const management=useManagement(businessId,manager?userId:null,committed);

 useEffect(()=>{
  const active=()=>{void refreshAuth();refresh();};window.addEventListener('focus',active);
  const visible=()=>{if(document.visibilityState==='visible')active();};document.addEventListener('visibilitychange',visible);
  return()=>{window.removeEventListener('focus',active);document.removeEventListener('visibilitychange',visible);};
 },[refresh,refreshAuth]);
 useEffect(()=>{
  const controller=new AbortController();queueMicrotask(()=>{
   if(controller.signal.aborted)return;setLoading(true);setError('');if(!userId){setStored(null);setLoading(false);return;}
   void Promise.all([
    calendarRequest({operation:'calendar',query:{businessId,expectedActorId:userId,dateFrom:first,dateTo:last,locationId:location||null,staffId:staff||null,serviceId:service||null,status:status as BusinessAppointment['status']||null,offset}},controller.signal),
    fetch(`/api/operations?businessId=${encodeURIComponent(businessId)}`,{cache:'no-store',signal:controller.signal}).then(async response=>{if(!response.ok)throw new BookingError(response.status===403?'FORBIDDEN':'TEMPORARY_FAILURE');return operationalWorkspaceSchema.parse((await response.json()).workspace);})
   ]).then(([result,workspace])=>{if(!controller.signal.aborted&&current.current===key)setStored({key,page:businessCalendarPageSchema.parse(result),workspace});}).catch(e=>{
    if(controller.signal.aborted||current.current!==key)return;const code=e instanceof BookingError?e.code:'TEMPORARY_FAILURE';setError(code);if(code==='UNAUTHENTICATED'||code==='FORBIDDEN'){setStored(null);setSelected(null);setForm(null);void refreshAuth();}
   }).finally(()=>{if(!controller.signal.aborted&&current.current===key)setLoading(false);});
  });return()=>controller.abort();
 },[businessId,userId,first,last,location,staff,service,status,offset,key,revision,refreshAuth]);
 const data=stored?.key===key&&userId&&allowed?stored:null;
 const change=(task:()=>void)=>{setOffset(0);setSelected(null);task();};
 return <><Header/><main id="main" className="page-container business-calendar"><div className="page-heading"><div><p className="eyebrow">{data?.page.business.name??access?.memberships.find(m=>m.businessId===businessId)?.businessName}</p><h1>{view==='customers'?c.customers:view==='overview'?c.overview:c.title}</h1></div><button className="button secondary" onClick={refresh}>{c.refresh}</button></div>
 <nav className="category-tabs" aria-label={t.workspace}><Link className="button secondary" href={`/dashboard/${businessId}/notifications`}>{notificationCopy[locale].title}</Link>{manager&&<Link className="button secondary" href={`/dashboard/${businessId}/reviews`}>{locale==='el'?'Αξιολογήσεις':'Reviews'}</Link>}{manager&&<Link className="button secondary" href={`/dashboard/${businessId}/analytics`}>{t.analytics}</Link>}{(['overview','calendar','customers','services','staff','schedules','exceptions','profile'] as const).map(section=><Link className="button secondary" aria-current={section===view?'page':undefined} href={`/dashboard/${businessId}${section==='overview'?'':`/${section}`}`} key={section}>{section==='overview'?c.overview:section==='profile'?t.businessProfile:section==='schedules'||section==='exceptions'?operationCopy[locale][section]:t[section]}</Link>)}</nav>
 {!manager&&<p>{c.readOnly}</p>}
 {view==='customers'?<CustomerDirectory businessId={businessId} userId={userId} permitted={manager} revision={revision} c={c} locale={locale}/>:<>
 {view!=='overview'&&<div className="calendar-toolbar"><button className="button secondary" onClick={()=>change(()=>setDate(todayCyprus()))}>{c.today}</button><button className="button secondary" aria-label={c.previous} onClick={()=>change(()=>setDate(shiftCalendarDate(date,mode==='day'?-1:-7)))}>←</button><label>{c.date}<input aria-label={c.date} type="date" value={date} onChange={e=>{if(e.target.value)change(()=>setDate(e.target.value));}}/></label><button className="button secondary" aria-label={c.next} onClick={()=>change(()=>setDate(shiftCalendarDate(date,mode==='day'?1:7)))}>→</button><label>{c.calendar}<select aria-label={c.calendar} value={mode} onChange={e=>change(()=>setMode(e.target.value as typeof mode))}>{(['day','week','agenda'] as const).map(v=><option key={v} value={v}>{c[v]}</option>)}</select></label></div>}
 <div className="calendar-toolbar"><label>{c.location}<select aria-label={c.location} value={location} onChange={e=>change(()=>setLocation(e.target.value))}><option value="">{c.all}</option>{data?.workspace.locations.map(l=><option key={l.id} value={l.id}>{l.address}</option>)}</select></label><label>{c.staff}<select aria-label={c.staff} value={staff} onChange={e=>change(()=>setStaff(e.target.value))}><option value="">{c.all}</option>{data?.workspace.staff.map(s=><option key={s.id} value={s.id}>{s.public_name}</option>)}</select></label><label>{c.service}<select aria-label={c.service} value={service} onChange={e=>change(()=>setService(e.target.value))}><option value="">{c.all}</option>{data?.workspace.services.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label>{c.status}<select aria-label={c.status} value={status} onChange={e=>change(()=>setStatus(e.target.value))}><option value="">{c.all}</option>{(['confirmed','completed','cancelled','no_show'] as const).map(s=><option key={s} value={s}>{c[s]}</option>)}</select></label></div>
 {manager&&<div className="row wrap"><button className="button" disabled={management.blocked} onClick={()=>{setForm('manual');setSelected(null);}}>{c.newBooking}</button><button className="button secondary" disabled={management.blocked} onClick={()=>{setForm('block');setSelected(null);}}>{c.block}</button></div>}
 {loading&&<p role="status">{c.loading}</p>}{error&&<section role="alert"><p>{error==='UNAUTHENTICATED'?c.unauthenticated:error==='FORBIDDEN'?c.forbidden:data?c.stale:c.error}</p><button className="button secondary" onClick={refresh}>{c.retry}</button></section>}
 {data&&<><p>{first} — {last} · Europe/Nicosia</p><div className="metric-grid">{(['total','confirmed','completed','upcoming','cancelled','noShow','bookedValue'] as const).map(metric=><div className="metric" key={metric}><span>{metric==='noShow'?c.noShowCount:c[metric]}</span><strong>{metric==='bookedValue'?`€${(data.page.summary.bookedValueCents/100).toFixed(2)}`:data.page.summary[metric]}</strong></div>)}</div><p className="small muted">{c.metricHint}</p><p className="small muted">{c.occupiedHint}</p>
 {form==='manual'&&manager&&userId&&<ManagementBookingForm key={`${businessId}:${userId}:${management.recovery?.token}:manual`} businessId={businessId} userId={userId} management={management} c={c} locale={locale} onClose={()=>setForm(null)}/>}
 {form==='block'&&manager&&<section className="workspace-panel"><button className="button secondary" onClick={()=>setForm(null)}>{c.close}</button><p>{c.blockHint}</p><ExceptionsEditor data={{...data.workspace,closures:[],timeOff:[]}} c={operationCopy[locale]} busy={management.blocked} save={async build=>{try{const input=build();if(input.action==='exception'&&input.id===null&&window.confirm(c.blockHint))await management.submit({operation:'block',payload:input.definition});}catch{setError('VALIDATION');}}}/></section>}
 {selected&&userId&&<AppointmentDetails key={`${businessId}:${userId}:${allowed}:${selected}`} id={selected} businessId={businessId} userId={userId} manager={manager} management={management} revision={revision} c={c} locale={locale} close={()=>setSelected(null)}/>}
 {!data.page.appointments.length?<section className="state-panel">{c.empty}</section>:<><div className={mode==='agenda'?'calendar-agenda':'calendar-agenda calendar-small-agenda'}><AppointmentList appointments={data.page.appointments} c={c} locale={locale} select={setSelected}/></div>{mode!=='agenda'&&<CalendarGrid dates={dates} appointments={data.page.appointments} c={c} locale={locale} select={setSelected}/>}</>}
 <div className="row wrap">{offset>0&&<button className="button secondary" onClick={()=>setOffset(Math.max(0,offset-100))}>{c.previous}</button>}{data.page.nextOffset!==null&&<button className="button secondary" onClick={()=>setOffset(data.page.nextOffset!)}>{c.more}</button>}</div>
 <ScheduleContext data={data.workspace} dates={dates} location={location} staff={staff} c={c} locale={locale}/><BookingShare slug={data.page.business.slug} published={data.page.business.published} c={c}/></>}
 </>}{manager&&!['FORBIDDEN','UNAUTHENTICATED'].includes(error)&&<ManagementRecoveryPanel management={management} c={c} staff={data?.workspace.staff}/>}</main><Footer/></>;
}

function AppointmentList({appointments,c,locale,select}:{appointments:BusinessAppointment[];c:CalendarCopy;locale:string;select:(id:string)=>void}){
 return <ul className="calendar-appointment-list">{appointments.map(a=><li key={a.id}><button className="calendar-appointment" onClick={()=>select(a.id)}><strong>{a.serviceName}</strong><span>{a.customerName??c.customer} · {a.staffName}</span><span>{cyprusTime(a.startsAt,locale)} — {cyprusTime(a.endsAt,locale)}</span><span>{c[a.status]} · {c[a.source]} · €{(a.priceCents/100).toFixed(2)}</span><span className="small">{c.buffers}: {a.bufferBeforeMinutes} / {a.bufferAfterMinutes} {c.minutes}</span></button></li>)}</ul>;
}
function CalendarGrid({dates,appointments,c,locale,select}:{dates:string[];appointments:BusinessAppointment[];c:CalendarCopy;locale:string;select:(id:string)=>void}){
 const people=[...new Map(appointments.map(a=>[a.staffId,a.staffName])).entries()];
 return <div className="calendar-scroll" tabIndex={0} aria-label={c.calendar}><div className="calendar-days" style={{gridTemplateColumns:`repeat(${dates.length}, minmax(${Math.max(240,people.length*160)}px,1fr))`}}>{dates.map(day=>{
  const window=calendarWindow(day,1),minutes=(Date.parse(window.until)-Date.parse(window.from))/60000;
  return <section className="calendar-day" key={day}><h2>{day}</h2><div className="row">{people.map(([id,name])=><span className="calendar-provider" key={id}>{name}</span>)}</div><div className="calendar-axis" style={{height:minutes}}>
  {Array.from({length:Math.ceil(minutes/60)},(_,i)=><span className="calendar-hour" key={i} style={{top:i*60}}>{cyprusClock(new Date(Date.parse(window.from)+i*3600000).toISOString(),locale)}</span>)}
  {appointments.map(a=>{const occupied=calendarSegments(day,a.occupiedFrom,a.occupiedUntil),actual=calendarSegments(day,a.startsAt,a.endsAt);if(!occupied)return null;const lane=people.findIndex(([id])=>id===a.staffId),width=100/people.length;return <div className={`calendar-occupied status-${a.status}`} key={a.id} style={{top:occupied.start,height:Math.max(occupied.end-occupied.start,4),left:`calc(${lane*width}% + 4px)`,width:`calc(${width}% - 8px)`}}><button className="calendar-event" aria-label={`${a.serviceName} ${cyprusTime(a.startsAt,locale)} ${c[a.status]}`} style={{top:actual?actual.start-occupied.start:0,height:actual?Math.max(actual.end-actual.start,24):24}} onClick={()=>select(a.id)}><strong>{a.serviceName}</strong><span>{a.customerName??c.customer}</span><span>{cyprusClock(a.startsAt,locale)} — {cyprusClock(a.endsAt,locale)}</span><span>{c[a.status]} · {c[a.source]}</span></button></div>;})}
 </div></section>;
 })}</div></div>;
}
function ScheduleContext({data,dates,location,staff,c,locale}:{data:OperationalWorkspace;dates:string[];location:string;staff:string;c:CalendarCopy;locale:string}){
 const w=calendarWindow(dates[0]!,dates.length);
 return <details className="workspace-panel"><summary>{c.schedule}</summary><p>{c.breaks}</p>{dates.map(date=>{
  const weekday=new Date(`${date}T12:00Z`).getUTCDay();const openings=data.locationHours.filter(h=>h.weekday===weekday&&(!location||h.location_id===location)),working=data.staffHours.filter(h=>h.weekday===weekday&&(!location||h.location_id===location)&&(!staff||h.staff_id===staff));
  return <section key={date}><h3>{date}</h3>{!openings.length&&!working.length&&<p>{c.noSchedule}</p>}{openings.map(h=><p key={h.id}>{c.location}: {data.locations.find(l=>l.id===h.location_id)?.address} {h.local_start} — {h.local_end}</p>)}{working.map(h=><p key={h.id}>{data.staff.find(s=>s.id===h.staff_id)?.public_name}: {h.local_start} — {h.local_end}</p>)}</section>;
 })}{[...data.closures.filter(r=>(!location||r.location_id===location)),...data.timeOff.filter(r=>!staff||r.staff_id===staff)].filter(r=>Date.parse(r.starts_at)<Date.parse(w.until)&&Date.parse(r.ends_at)>Date.parse(w.from)).map(r=><p key={r.id}>{c.block} · {'location_id' in r?data.locations.find(l=>l.id===r.location_id)?.address:data.staff.find(s=>s.id===r.staff_id)?.public_name}: {cyprusTime(r.starts_at,locale)} — {cyprusTime(r.ends_at,locale)} · {r.reason}</p>)}</details>;
}
function AppointmentDetails({businessId,userId,id,manager,management:m,revision,c,locale,close}:{businessId:string;userId:string;id:string;manager:boolean;management:Management;revision:number;c:CalendarCopy;locale:string;close:()=>void}){
 const [detail,setDetail]=useState<BusinessAppointmentDetail|null>(null),[error,setError]=useState(false),[reschedule,setReschedule]=useState(false),[reason,setReason]=useState(''),[now,setNow]=useState(()=>Date.now());
 useEffect(()=>{const controller=new AbortController();void calendarRequest({operation:'detail',businessId,expectedActorId:userId,id},controller.signal).then(result=>{if(!controller.signal.aborted){setNow(Date.now());setReschedule(false);setDetail(businessAppointmentDetailSchema.parse(result));setError(false);}}).catch(()=>{if(!controller.signal.aborted){setError(true);setDetail(null);}});return()=>controller.abort();},[businessId,userId,id,revision]);
 const a=detail?.appointment;
 return <section className="workspace-panel appointment-details" aria-label={c.details}><div className="row spread"><h2>{c.details}</h2><button className="button secondary" onClick={close}>{c.close}</button></div>{error?<p role="alert">{c.error}</p>:!a?<p role="status">{c.loading}</p>:<><dl className="calendar-detail-grid">{[[c.reference,a.reference],[c.version,String(a.version)],[c.status,c[a.status]],[c.customer,a.customerName??c.customer],[c.phone,a.contactPhone??c.noContact],[c.service,a.serviceName],[c.staff,a.staffName],[c.location,`${a.address}, ${a.city}`],[c.starts,cyprusTime(a.startsAt,locale)],[c.ends,cyprusTime(a.endsAt,locale)],[c.duration,`${a.durationMinutes} ${c.minutes}`],[c.buffers,`${a.bufferBeforeMinutes} / ${a.bufferAfterMinutes} ${c.minutes}`],[c.price,`€${(a.priceCents/100).toFixed(2)}`],[c.source,c[a.source]],...(a.cancelledAt?[[c.cancelledAt,cyprusTime(a.cancelledAt,locale)],[c.reason,a.cancellationReason??'']]:[])].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
 {manager&&a.status==='confirmed'&&<><label>{c.reason}<input value={reason} maxLength={300} onChange={e=>setReason(e.target.value)}/></label><div className="row wrap"><button className="button secondary" disabled={m.blocked||Date.parse(a.startsAt)<=now} onClick={()=>{if(window.confirm(c.confirmCancel))void m.submit({operation:'cancel',payload:{id:a.id,expectedVersion:a.version,reason:reason||null,idempotencyKey:crypto.randomUUID()}});}}>{c.cancel}</button><button className="button secondary" disabled={m.blocked||Date.parse(a.startsAt)<=now} onClick={()=>setReschedule(v=>!v)}>{c.reschedule}</button><button className="button secondary" disabled={m.blocked||Date.parse(a.endsAt)>now} onClick={()=>{if(window.confirm(c.confirmComplete))void m.submit({operation:'status',payload:{id:a.id,expectedVersion:a.version,status:'completed',idempotencyKey:crypto.randomUUID()}});}}>{c.complete}</button><button className="button secondary" disabled={m.blocked||Date.parse(a.startsAt)>now} onClick={()=>{if(window.confirm(c.confirmNoShow))void m.submit({operation:'status',payload:{id:a.id,expectedVersion:a.version,status:'no_show',idempotencyKey:crypto.randomUUID()}});}}>{c.noShow}</button></div></>}
 {reschedule&&a.status==='confirmed'&&<ManagementBookingForm businessId={businessId} userId={userId} management={m} c={c} locale={locale} appointment={a} onClose={()=>setReschedule(false)}/>}
 <h3>{c.history}</h3><ol>{detail.events.map(e=><li key={e.version}>{e.version} · {e.event} · {cyprusTime(e.at,locale)}</li>)}</ol></>}</section>;
}
function CustomerDirectory({businessId,userId,permitted,revision,c,locale}:{businessId:string;userId:string|null;permitted:boolean;revision:number;c:CalendarCopy;locale:string}){
 const [search,setSearch]=useState(''),[offset,setOffset]=useState(0),[state,setState]=useState<{key:string;page:BusinessCustomerPage}|null>(null),[error,setError]=useState(false);
 const key=JSON.stringify([businessId,userId,search,offset]);
 useEffect(()=>{const controller=new AbortController();if(!userId||!permitted)return;const timer=window.setTimeout(()=>void calendarRequest({operation:'customers',query:{businessId,expectedActorId:userId,search,offset}},controller.signal).then(result=>{if(!controller.signal.aborted){setState({key,page:businessCustomerPageSchema.parse(result)});setError(false);}}).catch(()=>{if(!controller.signal.aborted){setState(null);setError(true);}}),200);return()=>{window.clearTimeout(timer);controller.abort();};},[businessId,userId,search,offset,key,permitted,revision]);
 if(!permitted)return <p>{c.forbidden}</p>;
 const data=state?.key===key?state.page:null;
 return <section className="workspace-panel"><p>{c.directoryHint}</p><label>{c.search}<input type="search" value={search} maxLength={100} onChange={e=>{setSearch(e.target.value);setOffset(0);}}/></label>{error?<p role="alert">{c.error}</p>:!data?<p role="status">{c.loading}</p>:<><ul>{data.customers.map(customer=><li key={customer.id}><strong>{customer.name??c.customer}</strong> · {customer.phone??c.noContact} · {customer.appointments} · {cyprusTime(customer.lastAppointment,locale)}</li>)}</ul>{!data.customers.length&&<p>{c.empty}</p>}<div className="row wrap">{offset>0&&<button className="button secondary" onClick={()=>setOffset(Math.max(0,offset-50))}>{c.previous}</button>}{data.nextOffset!==null&&<button className="button secondary" onClick={()=>setOffset(data.nextOffset!)}>{c.more}</button>}</div></>}</section>;
}
