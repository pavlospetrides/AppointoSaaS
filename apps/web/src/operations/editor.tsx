'use client';
import {useCallback,useEffect,useState} from 'react';
import Link from 'next/link';
import {operationalWorkspaceSchema,operationalMutationSchema,publicCategorySchema} from '@rantelio/contracts';
import type {OperationalWorkspace} from '@rantelio/contracts';
import {Header,Footer} from '../components/ui';
import {usePreview} from '../components/preview-context';
import {operationCopy} from './copy';
import {ServiceForm,StaffForm,SettingsForm} from './forms';
import type {SaveOperation} from './forms';
import {HoursEditor} from './hours-editor';
import {ExceptionsEditor} from './exceptions-editor';
export function OperationsEditor({businessId,view}:{businessId:string;view:string}){
 const {locale,t}=usePreview(),c=operationCopy[locale];
 const [data,setData]=useState<OperationalWorkspace|null>(null),[categories,setCategories]=useState<{id:string;name:{en:string;el:string}}[]>([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[message,setMessage]=useState<'saved'|'invalid'|'error'|''>(''),[version,setVersion]=useState(0);
 const load=useCallback(async(signal?:AbortSignal)=>{const response=await fetch(`/api/operations?businessId=${encodeURIComponent(businessId)}`,{cache:'no-store',signal});if(!response.ok)throw Error('TEMPORARY_FAILURE');const result=await response.json();const workspace=operationalWorkspaceSchema.parse(result.workspace),groups=publicCategorySchema.array().parse(result.categories);if(!signal?.aborted){setData(workspace);setCategories(groups);setLoading(false);setVersion(v=>v+1);}},[businessId]);
 useEffect(()=>{const controller=new AbortController();queueMicrotask(()=>{if(!controller.signal.aborted)void load(controller.signal).catch(()=>{if(!controller.signal.aborted){setLoading(false);setMessage('error');}});});return()=>controller.abort();},[load]);
 const save:SaveOperation=async build=>{if(busy)return;setBusy(true);setMessage('');try{let input;try{input=operationalMutationSchema.parse({...build(),businessId});}catch{setMessage('invalid');return;}
 if((input.action==='service'||input.action==='staff')&&input.id&&!input.definition.active&&!window.confirm(c.confirm))return;
 const response=await fetch('/api/operations',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(input)});if(!response.ok){setMessage(response.status===400?'invalid':'error');return;}await load();setMessage('saved');}catch{setMessage('error');}finally{setBusy(false);}};
 const title=view==='services'?c.services:view==='staff'?c.staff:view==='schedules'?c.schedules:view==='exceptions'?c.exceptions:c.settings;
 return <><Header/><main id="main" className="page-container"><h1>{title}</h1><nav aria-label={t.workspace} className="category-tabs">{(['services','staff','schedules','exceptions','settings','profile'] as const).map(section=><Link className="button secondary" key={section} aria-current={section===view?'page':undefined} href={`/dashboard/${businessId}/${section}`}>{section==='profile'?t.businessProfile:c[section]}</Link>)}</nav>
 {loading?<p role="status">{c.loading}</p>:!data?<section className="state-panel" role="alert"><p>{c.error}</p><button className="button" onClick={()=>{setLoading(true);void load().catch(()=>{setLoading(false);setMessage('error');});}}>{c.retry}</button></section>:<>{data.role==='staff'&&<p>{c.readOnly}</p>}{message&&<p role={message==='saved'?'status':'alert'}>{c[message]}</p>}<div key={version} className="operations-content">
 {view==='services'&&<ServiceForm data={data} c={c} busy={busy} save={save} categories={categories} locale={locale}/>}{view==='staff'&&<StaffForm data={data} c={c} busy={busy} save={save}/>}{view==='schedules'&&<HoursEditor data={data} c={c} busy={busy} save={save}/>}{view==='exceptions'&&<ExceptionsEditor data={data} c={c} busy={busy} save={save}/>}{view==='settings'&&<SettingsForm data={data} c={c} busy={busy} save={save}/>}
 </div></>}
 </main><Footer/></>;
}
