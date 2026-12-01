'use client';
import {useState} from 'react';
import type {OperationalWorkspace,WeeklyInterval} from '@rantelio/contracts';
import type {OperationCopy} from './copy';
import type {SaveOperation} from './forms';
type Props={data:OperationalWorkspace;c:OperationCopy;busy:boolean;save:SaveOperation};
export function HoursEditor({data,c,busy,save}:Props){
 const [location,setLocation]=useState(data.locations.find(l=>l.active)?.id??'');const [staff,setStaff]=useState('');
 const source=staff?data.staffHours.filter(h=>h.staff_id===staff):data.locationHours;
 const initial=source.filter(h=>h.location_id===location).map(h=>({weekday:h.weekday,start:h.local_start.slice(0,5),end:h.local_end.slice(0,5)}));
 return <section className="workspace-panel"><h2>{c.schedules}</h2><p>{c.scheduleHint}</p><div className="row wrap"><label>{c.location}<select aria-label={c.location} value={location} onChange={event=>setLocation(event.target.value)}>{data.locations.filter(l=>l.active).map(l=><option key={l.id} value={l.id}>{l.address}</option>)}</select></label><label>{c.provider}<select aria-label={c.provider} value={staff} onChange={event=>setStaff(event.target.value)}><option value="">{c.opening}</option>{data.staff.map(s=><option key={s.id} value={s.id}>{s.public_name}{!s.active?` (${c.inactive})`:''}</option>)}</select></label></div>
 {location?<Week key={`${location}:${staff}`} initial={initial} location={location} staff={staff} c={c} save={save} disabled={busy||data.role==='staff'} busy={busy}/>:<p>{c.empty}</p>}</section>;
}
function Week({initial,location,staff,c,save,disabled,busy}:{initial:WeeklyInterval[];location:string;staff:string;c:OperationCopy;save:SaveOperation;disabled:boolean;busy:boolean}){
 const [intervals,setIntervals]=useState(initial);const [from,setFrom]=useState(1);const [targets,setTargets]=useState<number[]>([]);
 function change(index:number,key:'start'|'end',value:string){setIntervals(values=>values.map((interval,i)=>i===index?{...interval,[key]:value}:interval));}
 return <form className="settings-form" onSubmit={event=>{event.preventDefault();void save(()=>({action:'hours',locationId:location,staffId:staff||null,intervals}));}}><fieldset disabled={disabled}><legend>{staff?c.provider:c.opening}</legend>
 {c.days.map((day,weekday)=><fieldset key={weekday}><legend>{day}</legend><label><input type="checkbox" checked={!intervals.some(i=>i.weekday===weekday)} onChange={event=>setIntervals(values=>event.target.checked?values.filter(i=>i.weekday!==weekday):[...values,{weekday,start:'09:00',end:'17:00'}])}/>{c.closed}</label>
 {intervals.map((interval,index)=>interval.weekday===weekday?<div className="row wrap" key={index}><label>{day} {c.starts} {index+1}<input aria-label={`${day} ${c.starts} ${index+1}`} value={interval.start} onChange={event=>change(index,'start',event.target.value)} placeholder="09:00" required pattern="([01][0-9]|2[0-3]):[0-5][0-9]" maxLength={5}/></label><label>{day} {c.ends} {index+1}<input value={interval.end} onChange={event=>change(index,'end',event.target.value)} placeholder="17:00" required pattern="(([01][0-9]|2[0-3]):[0-5][0-9]|24:00)" maxLength={5}/></label><button type="button" className="button secondary" aria-label={`${c.remove} ${day} ${index+1}`} onClick={()=>setIntervals(values=>values.filter((_,i)=>i!==index))}>{c.remove}</button></div>:null)}
 <button className="button secondary" type="button" onClick={()=>setIntervals(values=>[...values,{weekday,start:'09:00',end:'17:00'}])}>{c.add}: {day}</button></fieldset>)}
 <fieldset><legend>{c.copy}</legend><label>{c.copyFrom}<select value={from} onChange={event=>setFrom(Number(event.target.value))}>{c.days.map((day,i)=><option key={i} value={i}>{day}</option>)}</select></label><p>{c.copyTo}</p><div className="row wrap">{c.days.map((day,i)=><label key={i}><input type="checkbox" checked={targets.includes(i)} onChange={event=>setTargets(values=>event.target.checked?[...values,i]:values.filter(v=>v!==i))}/>{day}</label>)}</div><button className="button secondary" type="button" onClick={()=>setIntervals(values=>[...values.filter(i=>!targets.includes(i.weekday)),...targets.flatMap(weekday=>values.filter(i=>i.weekday===from).map(i=>({...i,weekday})))])}>{c.copy}</button></fieldset>
 <button className="button secondary" type="button" onClick={()=>setIntervals([])}>{c.clearWeek}</button><button className="button" type="submit">{busy?c.saving:c.save}</button></fieldset></form>;
}
