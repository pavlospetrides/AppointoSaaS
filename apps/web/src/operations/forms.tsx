'use client';
import {useState} from 'react';
import {ProfessionalAvatar} from '../business/professional-avatar';
import type {OperationalWorkspace,OperationalMutation} from '@rantelio/contracts';
import {eurosToCents} from '@rantelio/domain';
import type {OperationCopy} from './copy';
type WithoutBusiness<T>=T extends unknown?Omit<T,'businessId'>:never;
export type OperationInput=WithoutBusiness<OperationalMutation>;
export type SaveOperation=(build:()=>OperationInput)=>Promise<void>;
type Props={data:OperationalWorkspace;c:OperationCopy;busy:boolean;save:SaveOperation};
const text=(form:FormData,key:string)=>String(form.get(key)??'');
const selected=(form:FormData,key:string)=>form.getAll(key).map(String);
export function ServiceForm({data,c,busy,save,categories,locale}:{categories:{id:string;name:{en:string;el:string}}[];locale:'en'|'el'}&Props){
 const [id,setId]=useState<string|null>(null);const record=data.services.find(s=>s.id===id);
 return <section className="workspace-panel"><h2>{c.services}</h2><div className="row wrap"><button className="button secondary" onClick={()=>setId(null)}>{c.newService}</button>{data.services.map(s=><button className="button secondary" key={s.id} onClick={()=>setId(s.id)}>{c.edit}: {s.name}{!s.active?` (${c.inactive})`:''}</button>)}{data.services.length===0&&<p>{c.empty}</p>}</div>
 <form key={id??'new'} className="settings-form" onSubmit={event=>{event.preventDefault();const form=new FormData(event.currentTarget);void save(()=>({action:'service',id,definition:{name:text(form,'name'),description:text(form,'description'),categoryId:text(form,'category'),priceCents:eurosToCents(text(form,'price')),durationMinutes:Number(text(form,'duration')),bufferBeforeMinutes:Number(text(form,'before')),bufferAfterMinutes:Number(text(form,'after')),active:form.has('active'),locationIds:selected(form,'locations'),staffIds:selected(form,'staff')}}));}}>
 <fieldset disabled={busy||data.role==='staff'}><legend>{record?`${c.edit}: ${record.name}`:c.newService}</legend>
 <label>{c.name}<input name="name" required maxLength={160} defaultValue={record?.name}/></label><label>{c.description}<textarea name="description" maxLength={4000} defaultValue={record?.description}/></label>
 <label>{c.category}<select aria-label={c.category} name="category" required defaultValue={record?.category_id}>{categories.map(cat=><option key={cat.id} value={cat.id}>{cat.name[locale]}</option>)}</select></label>
 <label>{c.price}<input name="price" inputMode="decimal" required defaultValue={record?(record.price_cents/100).toFixed(2):''}/></label>
 <label>{c.duration}<input name="duration" type="number" min={1} max={720} required defaultValue={record?.duration_minutes??30}/></label><label>{c.before}<input name="before" type="number" min={0} max={240} required defaultValue={record?.buffer_before_minutes??0}/></label><label>{c.after}<input name="after" type="number" min={0} max={240} required defaultValue={record?.buffer_after_minutes??0}/></label>
 <label><input name="active" type="checkbox" defaultChecked={record?.active??true}/>{c.active}</label>
 <fieldset><legend>{c.locations}</legend>{data.locations.filter(l=>l.active).map(l=><label key={l.id}><input name="locations" type="checkbox" value={l.id} defaultChecked={data.serviceLocations.some(a=>a.service_id===id&&a.location_id===l.id)}/>{l.address}, {l.city}</label>)}</fieldset>
 <fieldset><legend>{c.qualified}</legend>{data.staff.filter(s=>s.active).map(s=><label key={s.id}><input name="staff" type="checkbox" value={s.id} defaultChecked={data.staffServices.some(a=>a.service_id===id&&a.staff_id===s.id)}/>{s.public_name}</label>)}</fieldset>
 <button className="button" type="submit">{busy?c.saving:c.save}</button></fieldset></form></section>;
}
export function StaffForm({data,c,busy,save}:Props){
 const [id,setId]=useState<string|null>(null);const record=data.staff.find(s=>s.id===id);
 return <section className="workspace-panel"><h2>{c.staff}</h2><div className="row wrap"><button className="button secondary" onClick={()=>setId(null)}>{c.newStaff}</button>{data.staff.map(s=><button className="button secondary" key={s.id} aria-label={`${c.edit}: ${s.public_name}${!s.active?` (${c.inactive})`:''}`} onClick={()=>setId(s.id)}><ProfessionalAvatar businessId={s.business_id} staffId={s.id} name={s.public_name} size={32} authenticated/>{c.edit}: {s.public_name}{!s.active?` (${c.inactive})`:''}</button>)}{data.staff.length===0&&<p>{c.empty}</p>}</div>
 <form key={id??'new'} className="settings-form" onSubmit={event=>{event.preventDefault();const form=new FormData(event.currentTarget);void save(()=>({action:'staff',id,definition:{publicName:text(form,'name'),active:form.has('active'),locationIds:selected(form,'locations'),serviceIds:selected(form,'services'),...(data.role==='owner'?{userId:text(form,'user')||null}:{})}}));}}>
 <fieldset disabled={busy||data.role==='staff'}><legend>{record?`${c.edit}: ${record.public_name}`:c.newStaff}</legend><label>{c.name}<input name="name" required maxLength={120} defaultValue={record?.public_name}/></label><label><input name="active" type="checkbox" defaultChecked={record?.active??true}/>{c.active}</label>
 {data.role==='owner'&&<label>{c.account}<select aria-label={c.account} name="user" defaultValue={record?.user_id??''}><option value="">{c.noAccount}</option>{data.members.map(member=><option key={member.userId} value={member.userId}>{member.name} ({member.role})</option>)}</select></label>}
 <fieldset><legend>{c.locations}</legend>{data.locations.filter(l=>l.active).map(l=><label key={l.id}><input name="locations" type="checkbox" value={l.id} defaultChecked={data.staffLocations.some(a=>a.staff_id===id&&a.location_id===l.id)}/>{l.address}, {l.city}</label>)}</fieldset>
 <fieldset><legend>{c.offers}</legend>{data.services.filter(s=>s.active).map(s=><label key={s.id}><input name="services" type="checkbox" value={s.id} defaultChecked={data.staffServices.some(a=>a.staff_id===id&&a.service_id===s.id)}/>{s.name}</label>)}</fieldset><button className="button" type="submit">{busy?c.saving:c.save}</button></fieldset></form></section>;
}
export function SettingsForm({data,c,busy,save}:Props){
 const record=data.settings;
 return <section className="workspace-panel"><h2>{c.settings}</h2><p>{c.ownerOnly}</p><p>{c.policy}: {record?.policy_version??1}</p><form className="settings-form" onSubmit={event=>{event.preventDefault();const form=new FormData(event.currentTarget);void save(()=>({action:'settings',settings:{leadMinutes:Number(text(form,'lead')),horizonDays:Number(text(form,'horizon')),cancellationCutoffMinutes:Number(text(form,'cutoff'))*60,slotStepMinutes:Number(text(form,'step'))}}));}}><fieldset disabled={busy||data.role!=='owner'}><legend>{c.settings}</legend>
 <label>{c.lead}<input name="lead" type="number" min={0} max={43200} required defaultValue={record?.lead_minutes??60}/></label><label>{c.horizon}<input name="horizon" type="number" min={1} max={365} required defaultValue={record?.horizon_days??60}/></label><label>{c.cutoff}<input name="cutoff" type="number" min={0} max={720} step="any" required defaultValue={(record?.cancellation_cutoff_minutes??1440)/60}/></label><label>{c.step}<select aria-label={c.step} name="step" defaultValue={record?.slot_step_minutes??15}>{[5,6,10,12,15,20,30,60].map(value=><option key={value}>{value}</option>)}</select></label><button className="button">{busy?c.saving:c.save}</button></fieldset></form></section>;
}
