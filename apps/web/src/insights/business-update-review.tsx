'use client';
import {notifySuccess} from '@rantelio/api-client/feedback';
import {useState} from 'react';
import Image from 'next/image';
import {businessUpdatesSchema} from '@rantelio/contracts';
import type {BusinessUpdateCommand} from '@rantelio/contracts';
import {usePreview} from '../components/preview-context';
import {requestData} from './shared';
export function BusinessUpdateReview({businessId,actor,published}:{businessId:string;actor:string;published:boolean}){
 const {locale}=usePreview(),el=locale==='el',identity={businessId,expectedActorId:actor};
 const [data,setData]=useState<ReturnType<typeof businessUpdatesSchema.parse>|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[reason,setReason]=useState('');
 const load=async()=>setData(businessUpdatesSchema.parse(await requestData('/api/business-updates',{operation:'changes',...identity})));
 const run=async(task:()=>Promise<unknown>)=>{if(busy)return;setBusy(true);setError('');try{await task();}catch(e){setError(e instanceof Error&&e.message==='SCHEMA_REQUIRED'?(el?'Απαιτείται εγκατάσταση του ελεγμένου SQL.':'Reviewed SQL must be installed before reviewing updates.'):(el?'Η ενέργεια δεν ολοκληρώθηκε. Ανανεώστε και δοκιμάστε ξανά.':'Could not complete the action. Refresh and retry.'));}finally{setBusy(false);}};
 const decide=async(operation:'profileDecision'|'mediaDecision',id:string,action:'approve'|'reject')=>{
  const command:BusinessUpdateCommand={...identity,operation,id,action,reason,requestId:crypto.randomUUID()};await requestData('/api/business-updates',command);await load();notifySuccess('changesSaved',{actor,key:command.requestId});
 };
 return <section><h3>{el?'Αλλαγές προφίλ και φωτογραφιών':'Profile and photo review'}</h3><button type="button" className="button secondary" disabled={busy} onClick={()=>void run(load)}>{el?'Προβολή / ανανέωση αλλαγών':'Load / refresh changes'}</button>{error&&<p role="alert">{error}</p>}{data&&<><label>{el?'Αιτιολογία απόφασης':'Decision reason'}<textarea value={reason} maxLength={500} onChange={event=>setReason(event.target.value)} disabled={busy}/></label>{data.profile&&<section><h4>{el?'Προτεινόμενο προφίλ':'Proposed profile'}</h4><dl>{Object.entries(data.profile.profile).filter(([key])=>key!=='location').map(([key,value])=><div key={key}><dt>{key}</dt><dd>{String(value)}</dd></div>)}</dl>{data.profile.profile.location&&<p>{data.profile.profile.location.address}, {data.profile.profile.location.city}, {data.profile.profile.location.district}</p>}{published&&<Decisions busy={busy||!reason.trim()} el={el} decide={action=>void run(()=>decide('profileDecision',data.profile!.id,action))}/>}</section>}{data.media.map(media=><section key={media.id}><p>{media.kind} · {media.approved?(el?'Εγκεκριμένη':'Approved'):(el?'Προς έλεγχο':'Pending review')}</p><Image unoptimized src={`/api/business-media/${media.id}`} alt={media.kind} width={220} height={160} style={{objectFit:'contain'}}/>{published&&media.approved===false&&<Decisions busy={busy||!reason.trim()} el={el} decide={action=>void run(()=>decide('mediaDecision',media.id,action))}/>}</section>)}{!data.profile&&!data.media.length&&<p>{el?'Δεν υπάρχουν αλλαγές.':'No changes.'}</p>}</>}</section>;
}
function Decisions({busy,el,decide}:{busy:boolean;el:boolean;decide:(action:'approve'|'reject')=>void}){return <div className="row wrap"><button type="button" className="button" disabled={busy} onClick={()=>decide('approve')}>{el?'Έγκριση':'Approve'}</button><button type="button" className="button secondary" disabled={busy} onClick={()=>decide('reject')}>{el?'Απόρριψη':'Reject'}</button></div>;}
