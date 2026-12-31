'use client';
import {uploadBrowserPhoto} from './browser-photo-operation';
import {businessEditCopy} from '@rantelio/i18n';
import {notifySuccess,notifyFailure} from '@rantelio/api-client/feedback';
import {canEditBusiness,hasImmediateBusinessEdits} from '@rantelio/domain';
import {useEffect,useRef,useState} from 'react';
import Image from 'next/image';
import {useAuth} from '../auth/client';
import {ownerBusinessSchema} from '@rantelio/contracts';
import type {OwnerBusiness} from '@rantelio/contracts';
import {prepareBrowserPhoto} from './prepare-browser-photo';
export function WizardLogo({business,locale,refresh,kind='logo',onSaved}:{business:OwnerBusiness;locale:'en'|'el';refresh:()=>Promise<unknown>;kind?:'logo'|'cover';onSaved?:()=>void}){
 const {access}=useAuth();const actor=access?.profile.id,el=locale==='el',cover=kind==='cover',saved=business.media.find(m=>m.kind===kind);
 const [busy,setBusy]=useState(false),[error,setError]=useState(false),[file,setFile]=useState<File|null>(null),[preview,setPreview]=useState(''),[position,setPosition]=useState(.5);
 const [uploading,setUploading]=useState(false);
 const operation=useRef<AbortController|null>(null);useEffect(()=>()=>{operation.current?.abort();operation.current=null;},[actor,business.id,kind]);
 const confirmedMedia=async()=>{const result=await refresh();return ownerBusinessSchema.parse(result&&typeof result==='object'&&'business' in result?result.business:result).media;};
 const editable=canEditBusiness(business),label=cover?(el?'Εξώφυλλο επιχείρησης':'Business cover'):(el?'Λογότυπο':'Business logo');
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview);},[preview]);
 async function upload(){if(!file||busy||operation.current)return;const controller=new AbortController();operation.current=controller;setBusy(true);setUploading(true);setError(false);try{
  if(!actor)throw Error('FORBIDDEN');const photo=await prepareBrowserPhoto(file,cover,position,controller.signal);
  const id=await uploadBrowserPhoto({actor,business:business.id,kind,photo,read:confirmedMedia,signal:controller.signal,required:(process.env.NEXT_PUBLIC_APP_ENV??'development')!=='development'||process.env.NEXT_PUBLIC_MEDIA_RECOVERY_REQUIRED==='true'});
  if(controller.signal.aborted)return;setFile(null);setPreview('');notifySuccess('photoSaved',{actor,key:id});onSaved?.();
 }catch{if(!controller.signal.aborted){setError(true);notifyFailure({actor,onRetry:()=>void upload()});}}finally{if(operation.current===controller){operation.current=null;setBusy(false);setUploading(false);}}}
 async function remove(){if(!saved||busy)return;setBusy(true);setError(false);try{
  const response=await fetch('/api/business-media',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({businessId:business.id,mediaId:saved.id,expectedActorId:actor}),signal:AbortSignal.timeout(30000)});if(!response.ok)throw Error('IMAGE');if((await confirmedMedia()).some(media=>media.id===saved.id))throw Error('IMAGE');setFile(null);setPreview('');notifySuccess('photoRemoved',{actor,key:saved.id});
 }catch{setError(true);}finally{setBusy(false);}}
 const src=preview||(saved?`/api/business-media/${saved.id}`:'');
 return <section className="workspace-panel"><h3>{label} ({el?'προαιρετικό':'optional'})</h3>{src?<Image unoptimized src={src} width={cover?320:100} height={cover?180:100} alt={label} style={{maxWidth:'100%',height:'auto',aspectRatio:cover?'16 / 9':'1',objectFit:cover?'cover':'contain',objectPosition:`${position*100}% ${position*100}%`}}/>:<p>{el?'Χωρίς φωτογραφία':'No photo'}</p>}{editable?<fieldset disabled={busy}>{hasImmediateBusinessEdits(business)&&<p role="note">{businessEditCopy[locale].immediate}</p>}<p>JPEG, PNG, WebP, HEIC/HEIF · 5 MiB</p><label>{saved?(el?'Αντικατάσταση':'Replace photo'):(el?'Επιλογή φωτογραφίας':'Choose photo')}<input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" onChange={event=>{const chosen=event.target.files?.[0]??null;setFile(chosen);setPreview(chosen?URL.createObjectURL(chosen):'');setPosition(.5);setError(false);event.target.value='';}}/></label>{file&&<>{cover&&<label>{el?'Περικοπή εξωφύλλου':'Crop cover'}<input type="range" min="0" max="1" step="0.01" value={position} onChange={event=>setPosition(Number(event.target.value))}/></label>}<button className="button" type="button" onClick={()=>void upload()}>{el?'Μεταφόρτωση φωτογραφίας':'Upload photo'}</button><button className="button secondary" type="button" onClick={()=>{setFile(null);setPreview('');setError(false);}}>{el?'Παράλειψη':'Discard photo / skip'}</button></>}{saved&&<button className="button secondary" type="button" onClick={()=>void remove()}>{el?'Αφαίρεση φωτογραφίας':'Remove photo'}</button>}</fieldset>:<p>{el?'Οι αλλαγές ακολουθούν τον έλεγχο προφίλ.':'Photo changes follow existing profile moderation.'}</p>}{busy&&<p role="status">{el?'Αποθήκευση φωτογραφίας…':'Saving photo…'}</p>}{uploading&&<button className="button secondary" type="button" onClick={()=>operation.current?.abort()}>{el?'Ακύρωση μεταφόρτωσης':'Cancel upload'}</button>}{error&&<p role="alert">{el?'Η φωτογραφία δεν αποθηκεύτηκε. Δοκιμάστε ξανά ή παραλείψτε την.':'Photo was not saved. Retry or skip this optional photo.'}</p>}</section>;
}
