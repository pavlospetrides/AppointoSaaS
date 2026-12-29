'use client';
import {useEffect,useRef} from 'react';
import type {CSSProperties} from 'react';
import type {BusinessAppointment} from '@rantelio/contracts';
import {businessTimeline,calendarDates,employeeColors,shiftCalendarDate,timelineClock} from '@rantelio/domain';
import type {CalendarDraft} from '@rantelio/domain';
import {todayCyprus} from './copy';
import {ProfessionalAvatar} from '../business/professional-avatar';

export function BusinessTimeline({businessId,date,appointments,employees,staff,locale,selectDate,selectStaff,open,create,blocked=false}:{businessId?:string;date:string;appointments:BusinessAppointment[];employees:{id:string;name:string}[];staff:string;locale:string;selectDate:(date:string)=>void;selectStaff:(id:string)=>void;open:(id:string)=>void;create?:(draft:CalendarDraft)=>void;blocked?:boolean}){
 const el=locale==='el',days=calendarDates(date,'week'),timeline=businessTimeline(date,appointments),colors=employeeColors([...employees.map(s=>s.id),...appointments.map(a=>a.staffId)]),scroll=useRef<HTMLDivElement>(null);
 const firstStart=timeline.placed[0]?.start??540;
 useEffect(()=>{if(scroll.current)scroll.current.scrollTop=Math.max(0,(firstStart-timeline.start-30)*1.8);},[date,timeline.start,firstStart]);
 const heading=new Intl.DateTimeFormat(el?'el-CY':'en-GB',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(`${date}T12:00Z`));
 return <section className="business-timeline" aria-label={el?'Πρόγραμμα ραντεβού':'Appointment schedule'}>
 <div className="timeline-heading"><div><h2>{heading}</h2><p>{timeline.placed.length} {el?'ραντεβού':'appointments'} · Europe/Nicosia</p></div>{create&&<button className="timeline-add" aria-label={el?'Νέα κράτηση':'New manual booking'} disabled={blocked} onClick={()=>create({date,staffId:staff||undefined})}>+</button>}</div>
 <div className="timeline-navigation"><button aria-label={el?'Προηγούμενη εβδομάδα':'Previous week'} onClick={()=>selectDate(shiftCalendarDate(date,-7))}>‹</button><button onClick={()=>selectDate(todayCyprus())}>{el?'Σήμερα':'Today'}</button><button aria-label={el?'Επόμενη εβδομάδα':'Next week'} onClick={()=>selectDate(shiftCalendarDate(date,7))}>›</button></div>
 <div className="timeline-week" role="group" aria-label={el?'Ημέρες εβδομάδας':'Days of week'}>{days.map(day=><button key={day} aria-pressed={day===date} onClick={()=>selectDate(day)} aria-label={day} className={day===date?'active':''}><span>{new Intl.DateTimeFormat(el?'el-CY':'en-GB',{weekday:'short',timeZone:'UTC'}).format(new Date(`${day}T12:00Z`))}</span><strong>{Number(day.slice(-2))}</strong><span className="timeline-dots">{appointments.some(a=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Nicosia'}).format(new Date(a.startsAt))===day)?'•••':' '}</span></button>)}</div>
 <div className="timeline-legend" role="group" aria-label={el?'Προσωπικό':'Employees'}><button aria-pressed={!staff} onClick={()=>selectStaff('')}>{el?'Όλοι οι εργαζόμενοι':'All employees'}</button>{employees.map(person=><button key={person.id} aria-label={person.name} aria-pressed={staff===person.id} onClick={()=>selectStaff(person.id)}><i style={{background:colors.get(person.id)}}/><ProfessionalAvatar businessId={businessId} staffId={person.id} name={person.name} size={28} authenticated/>{person.name}</button>)}</div>
 <div className="timeline-scroll" ref={scroll}><div className="timeline-axis" style={{height:(timeline.end-timeline.start)*1.8+16,minWidth:Math.max(260,...timeline.placed.map(p=>p.columns*140+52))}}>
 {timeline.hours.map(minute=><div key={minute} className="timeline-hour" style={{top:(minute-timeline.start)*1.8+8}}><span>{timelineClock(timeline.instant(minute),locale)}</span><i/></div>)}
 {create&&timeline.hours.flatMap(minute=>[minute,minute+30]).filter(minute=>minute<timeline.end).map(minute=><button key={minute} className="timeline-slot" disabled={blocked} style={{top:(minute-timeline.start)*1.8+8,height:54}} aria-label={`${el?'Νέα κράτηση':'New booking'} ${date} ${timelineClock(timeline.instant(minute),locale,true)}`} onClick={()=>create({date,staffId:staff||undefined,startsAt:timeline.instant(minute)})}/>)}
 <div className="timeline-events" key={date}>{timeline.placed.map(({appointment:a,start,end,lane,columns})=><button className="timeline-event" key={a.id} onClick={()=>open(a.id)} aria-label={`${a.customerName??(el?'Πελάτης':'Customer')} · ${a.serviceName} · ${a.staffName} · ${timelineClock(a.startsAt,locale,true)} – ${timelineClock(a.endsAt,locale,true)}`} style={{'--employee':colors.get(a.staffId),top:(start-timeline.start)*1.8,height:(end-start)*1.8-4,left:`${lane/columns*100}%`,width:`calc(${100/columns}% - 4px)`} as CSSProperties}><strong>{a.customerName??(el?'Πελάτης':'Customer')}</strong><span>{a.serviceName}</span><span>{a.staffName} · {timelineClock(a.startsAt,locale)}–{timelineClock(a.endsAt,locale)}</span></button>)}</div>
 {!timeline.placed.length&&<p className="timeline-empty">{el?'Δεν υπάρχουν ραντεβού αυτή την ημέρα.':'Nothing scheduled for this day.'}</p>}
 </div></div></section>;
}
