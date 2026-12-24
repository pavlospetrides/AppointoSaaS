'use client';
import {canEditBusiness} from '@rantelio/domain';
import {useEffect,useState} from 'react';
import Image from 'next/image';
import {useAuth} from '../auth/client';
import {ownerBusinessSchema} from '@rantelio/contracts';
import type {OwnerBusiness} from '@rantelio/contracts';
import {prepareBrowserPhoto} from './prepare-browser-photo';
export function WizardLogo({business,locale,refresh,kind='logo'}:{business:OwnerBusiness;locale:'en'|'el';refresh:()=>Promise<unknown>;kind?:'logo'|'cover'}){
 const {access}=useAuth();const actor=access?.profile.id,el=locale==='el',cover=kind==='cover',saved=business.media.find(m=>m.kind===kind);
 const [busy,setBusy]=useState(false),[error,setError]=useState(false),[file,setFile]=useState<File|null>(null),[preview,setPreview]=useState(''),[position,setPosition]=useState(.5);
 const confirmedMedia=async()=>{const result=await refresh();return ownerBusinessSchema.parse(result&&typeof result==='object'&&'business' in result?result.business:result).media;};
 const editable=canEditBusiness(business),label=cover?(el?'Εξώφυλλο επιχείρησης':'Business cover'):(el?'Λογότυπο':'Business logo');
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview);},[preview]);
 async function upload(){if(!file||busy)return;setBusy(true);setError(false);try{
  if(!actor)throw Error('FORBIDDEN');const photo=await prepareBrowserPhoto(file,cover,position),form=new FormData();form.set('businessId',business.id);form.set('kind',kind);form.set('expectedActorId',actor);form.set('file',photo);
  const response=await fetch('/api/business-media',{method:'POST',body:form,signal:AbortSignal.timeout(30000)});if(!response.ok)throw Error('IMAGE');const receipt=await response.json();if(!(await confirmedMedia()).some(media=>media.id===receipt.id&&media.kind===kind))throw Error('IMAGE');setFile(null);setPreview('');
 }catch{setError(true);}finally{setBusy(false);}}
 async function remove(){if(!saved||busy)return;setBusy(true);setError(false);try{
  const response=await fetch('/api/business-media',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({businessId:business.id,mediaId:saved.id,expectedActorId:actor}),signal:AbortSignal.timeout(30000)});if(!response.ok)throw Error('IMAGE');if((await confirmedMedia()).some(media=>media.id===saved.id))throw Error('IMAGE');setFile(null);setPreview('');
 }catch{setError(true);}finally{setBusy(false);}}
 const src=preview||(saved?`/api/business-media/${saved.id}`:'');
 return <section className="workspace-panel"><h3>{label} ({el?'προαιρετικό':'optional'})</h3>{src?<Image unoptimized src={src} width={cover?320:100} height={cover?180:100} alt={label} style={{maxWidth:'100%',height:'auto',aspectRatio:cover?'16 / 9':'1',objectFit:cover?'cover':'contain',objectPosition:`${position*100}% ${position*100}%`}}/>:<p>{el?'Χωρίς φωτογραφία':'No photo'}</p>}{editable?<fieldset disabled={busy}><p>JPEG, PNG, WebP, HEIC/HEIF · 5 MiB</p><label>{saved?(el?'Αντικατάσταση':'Replace photo'):(el?'Επιλογή φωτογραφίας':'Choose photo')}<input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" onChange={event=>{const chosen=event.target.files?.[0]??null;setFile(chosen);setPreview(chosen?URL.createObjectURL(chosen):'');setPosition(.5);setError(false);event.target.value='';}}/></label>{file&&<>{cover&&<label>{el?'Περικοπή εξωφύλλου':'Crop cover'}<input type="range" min="0" max="1" step="0.01" value={position} onChange={event=>setPosition(Number(event.target.value))}/></label>}<button className="button" type="button" onClick={()=>void upload()}>{el?'Μεταφόρτωση φωτογραφίας':'Upload photo'}</button><button className="button secondary" type="button" onClick={()=>{setFile(null);setPreview('');setError(false);}}>{el?'Παράλειψη':'Discard photo / skip'}</button></>}{saved&&<button className="button secondary" type="button" onClick={()=>void remove()}>{el?'Αφαίρεση φωτογραφίας':'Remove photo'}</button>}</fieldset>:<p>{el?'Οι αλλαγές ακολουθούν τον έλεγχο προφίλ.':'Photo changes follow existing profile moderation.'}</p>}{error&&<p role="alert">{el?'Η φωτογραφία δεν αποθηκεύτηκε. Δοκιμάστε ξανά ή παραλείψτε την.':'Photo was not saved. Retry or skip this optional photo.'}</p>}</section>;
}
