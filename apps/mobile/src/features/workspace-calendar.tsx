import {WorkspacePendingSave} from './workspace-pending-save';
import {useCallback,useEffect,useState} from 'react';
import {useFocusEffect} from 'expo-router';
import {getBusinessCalendarRange,cyprusDate,formatCyprusInstant} from '@rantelio/api-client';
import type {BusinessAppointment} from '@rantelio/contracts';
import {calendarDates,shiftCalendarDate} from '@rantelio/domain';
import {money} from '@rantelio/i18n';
import {Action,Chip,Field,Label,Notice,Page,Panel,Row} from '../components/ui';
import {authClient} from '../lib/auth-client';
import {usePreview} from '../lib/preview-context';
import {useBusinessWorkspace} from './workspace-context';
import {workspaceCopy} from './workspace-copy';
export function WorkspaceCalendar({dashboard=false}:{dashboard?:boolean}){
 const ws=useBusinessWorkspace(),{locale}=usePreview(),c=workspaceCopy[locale];
 const [date,setDate]=useState(cyprusDate),[mode,setMode]=useState<'day'|'week'|'month'>('day'),[staff,setStaff]=useState(''),[location,setLocation]=useState(''),[service,setService]=useState(''),[status,setStatus]=useState<BusinessAppointment['status']|''>(''),[attempt,setAttempt]=useState(0);
 const [record,setRecord]=useState<{key:string;rows:BusinessAppointment[]}|null>(null),[error,setError]=useState(false),[loading,setLoading]=useState(true);
 let dates:string[]=[];try{dates=mode==='month'?Array.from({length:new Date(Date.UTC(Number(date.slice(0,4)),Number(date.slice(5,7)),0)).getUTCDate()},(_,i)=>`${date.slice(0,7)}-${String(i+1).padStart(2,'0')}`):calendarDates(date,mode);}catch{/* Invalid input never reaches the API. */}
 const first=dates[0]??'',last=dates.at(-1)??'',key=JSON.stringify([ws.businessId,ws.actor,first,last,staff,location,service,status]);
 useFocusEffect(useCallback(()=>{setAttempt(v=>v+1);},[]));
 useEffect(()=>{const controller=new AbortController();queueMicrotask(()=>{if(controller.signal.aborted)return;if(!first||!last||!authClient){setLoading(false);setError(true);return;}setLoading(true);setError(false);
  void getBusinessCalendarRange(authClient,{businessId:ws.businessId,expectedActorId:ws.actor,dateFrom:first,dateTo:last,staffId:staff||null,locationId:location||null,serviceId:service||null,status:status||null},controller.signal).then(rows=>{if(!controller.signal.aborted)setRecord({key,rows});},()=>{if(!controller.signal.aborted)setError(true);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});});return()=>controller.abort();
 },[key,ws.businessId,ws.actor,first,last,staff,location,service,status,attempt]);
 const rows=record?.key===key?record.rows:[],prefix=`/workspace/${ws.businessId}`;
 const shift=(direction:number)=>{try{if(mode==='month'){const d=new Date(`${date}T12:00Z`);d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+direction);setDate(d.toISOString().slice(0,10));}else setDate(shiftCalendarDate(date,direction*(mode==='week'?7:1)));}catch{setError(true);}};
 return <Page title={dashboard?c.dashboard:c.calendar} synthetic={false}><WorkspacePendingSave/><Row style={{justifyContent:'space-between'}}><Label kind="title">{ws.name}</Label><Action title={c.businesses} secondary href="/business-hub"/></Row>{dashboard&&<Panel><Label>{ws.snapshot?.business.status??ws.role}</Label><Label>{locale==='el'?'Ραντεβού στην επιλεγμένη περίοδο':'Appointments in selected period'}: {rows.length}</Label><Label>{locale==='el'?'Αξία επιβεβαιωμένων ραντεβού':'Confirmed appointment value'}: {money(rows.filter(a=>a.status==='confirmed').reduce((n,a)=>n+a.priceCents,0),locale)}</Label></Panel>}
 <Row>{(['day','week','month'] as const).map(value=><Chip key={value} title={c[value]} selected={mode===value} onPress={()=>setMode(value)}/>)}</Row><Field label={c.date} value={date} onChangeText={setDate} maxLength={10}/><Row><Action title={c.previous} secondary onPress={()=>shift(-1)}/><Action title={c.next} secondary onPress={()=>shift(1)}/><Action title={c.refresh} secondary onPress={()=>setAttempt(v=>v+1)}/></Row>
 <Row><Chip title={locale==='el'?'Όλοι':'All professionals'} selected={!staff} onPress={()=>setStaff('')}/>{ws.workspace.staff.filter(s=>s.active).map(s=><Chip key={s.id} title={s.public_name} selected={staff===s.id} onPress={()=>setStaff(s.id)}/>)}</Row><Row><Chip title={locale==='el'?'Όλες οι τοποθεσίες':'All locations'} selected={!location} onPress={()=>setLocation('')}/>{ws.workspace.locations.filter(l=>l.active).map(l=><Chip key={l.id} title={l.address} selected={location===l.id} onPress={()=>setLocation(l.id)}/>)}</Row>
 <Row><Chip title={locale==='el'?'Όλες οι υπηρεσίες':'All services'} selected={!service} onPress={()=>setService('')}/>{ws.workspace.services.map(s=><Chip key={s.id} title={s.name} selected={service===s.id} onPress={()=>setService(s.id)}/>)}</Row><Row><Chip title={locale==='el'?'Όλες οι καταστάσεις':'All statuses'} selected={!status} onPress={()=>setStatus('')}/>{(['confirmed','completed','cancelled','no_show'] as const).map(s=><Chip key={s} title={locale==='el'?{confirmed:'Επιβεβαιωμένα',completed:'Ολοκληρωμένα',cancelled:'Ακυρωμένα',no_show:'Μη εμφάνιση'}[s]:{confirmed:'Confirmed',completed:'Completed',cancelled:'Cancelled',no_show:'No-show'}[s]} selected={status===s} onPress={()=>setStatus(s)}/>)}</Row>
 {ws.role!=='staff'&&<Action title={c.newBooking} href={`${prefix}/book`}/>}{loading&&<Label>{c.loading}</Label>}{error&&<Notice>{c.error}</Notice>}{!loading&&!error&&!rows.length&&<Notice>{c.empty}</Notice>}
 {!loading&&mode==='month'&&<Row>{dates.map(day=><Chip key={day} title={`${day.slice(-2)} · ${rows.filter(a=>cyprusDate(a.startsAt)===day).length}`} selected={day===date} onPress={()=>{setDate(day);setMode('day');}}/>)}</Row>}
 {rows.map(a=><Panel key={a.id}><Label kind="title">{a.serviceName}</Label><Label>{formatCyprusInstant(a.startsAt,locale)} – {formatCyprusInstant(a.endsAt,locale)}</Label><Label>{a.staffName} · {a.status}</Label>{Boolean(a.customerName)&&<Label>{a.customerName}</Label>}<Action title={c.details} secondary href={`${prefix}/appointment/${a.id}`}/></Panel>)}
 </Page>;
}
