'use client';
import {notifySuccess,operationSuccess} from '@rantelio/api-client/feedback';
import {canEditBusiness} from '@rantelio/domain';
import {useCallback,useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {onboardingOperationSchema,onboardingSnapshotSchema,onboardingResultSchema,businessSetupPreferencesSchema} from '@rantelio/contracts';
import type {OnboardingOperation,OnboardingSnapshot} from '@rantelio/contracts';
import {onboardingStep,onboardingError,reconstructTeamMode,assertPersistedOperation,profileSaveMatches,OnboardingValidationError} from '@rantelio/domain';
import {WizardServices,WizardTeam} from './wizard-records';
import type {OperationInput} from '../operations/forms';
import {Header,Footer} from '../components/ui';
import {usePreview} from '../components/preview-context';
import {authAction,useAuth} from '../auth/client';
import {bookingStorage} from '../booking/transport';
import {SettingsForm} from '../operations/forms';
import type {SaveOperation} from '../operations/forms';
import {WizardSchedules} from './wizard-schedules';
import type {ScheduleTarget} from '@rantelio/contracts';

import {operationCopy} from '../operations/copy';
import {onboardingCopy} from './onboarding-copy';
import {draftFromBusiness} from './form';
import {onboardingProfileFromForm} from './onboarding-profile-form';
import {WizardProfile,WizardReview} from './wizard-profile';
type Category={id:string;slug:string;name:{en:string;el:string}};
type WizardProps={categories:Category[];initialBusinessId?:string;initialStep?:number};
export function BusinessOnboarding(props:WizardProps){
 const {access,loading}=useAuth();const {t}=usePreview();
 if(loading)return <><Header/><main id="main" className="page-container"><p role="status">{t.authWorking}</p></main></>;
 if(!access)return <><Header/><main id="main" className="page-container"><Link href="/login?next=%2Fonboarding">{t.login}</Link></main></>;
 return <BusinessWizard key={`${access.profile.id}:${props.initialBusinessId??''}`} {...props}/>;
}
function BusinessWizard({categories,initialBusinessId='',initialStep}:WizardProps){
 const {locale,t}=usePreview(),c=onboardingCopy[locale],o=operationCopy[locale];
 const {access,refresh}=useAuth();const router=useRouter();const actor=access?.profile.id;
 const [businessId,setBusinessId]=useState(initialBusinessId),[snapshot,setSnapshot]=useState<OnboardingSnapshot|null>(null),[step,setStep]=useState(initialStep??1),[busy,setBusy]=useState(false),[loading,setLoading]=useState(Boolean(initialBusinessId)),[message,setMessage]=useState(''),[version,setVersion]=useState(0),[dirty,setDirty]=useState(false),[mode,setMode]=useState<'solo'|'team'>('solo'),[pending,setPending]=useState<OnboardingOperation|null>(null);

 const [scheduleVersion,setScheduleVersion]=useState(0);
 const completed=useRef(0),createdBusinessId=useRef(initialBusinessId);
 const mutex=useRef(false),body=useRef<HTMLDivElement>(null),intent=useRef<'stay'|'continue'|'exit'>('stay'),currentActor=useRef(actor),generation=useRef(0);
 useEffect(()=>{currentActor.current=actor;if(actor)try{localStorage.setItem(`rantelio.mode:${actor}`,'business');}catch{/* Saving remains disabled if durable storage is unavailable. */}},[actor]);
 const key=actor&&businessId?`rantelio.onboarding.v1:${actor}:${businessId}`:null;
 const load=useCallback(async(id=businessId,confirm?:(data:OnboardingSnapshot)=>void)=>{
  if(!id||!actor)return;const request=++generation.current;
  const response=await fetch(`/api/onboarding?businessId=${encodeURIComponent(id)}`,{cache:'no-store'});if(!response.ok)throw Error('LOAD');
  const data=onboardingSnapshotSchema.parse(await response.json());
  if(currentActor.current!==actor||request!==generation.current)return;
  confirm?.(data);setSnapshot(data);let mode=reconstructTeamMode(data.workspace,actor);try{const preferences=await fetch('/api/business-setup?businessId='+encodeURIComponent(id),{cache:'no-store'});if(preferences.ok)mode=businessSetupPreferencesSchema.parse(await preferences.json()).teamMode??mode;}catch{/* No fabricated preference persistence. */}if(currentActor.current!==actor||request!==generation.current)return;setMode(mode);setVersion(v=>v+1);setLoading(false);return data;
 },[actor,businessId]);
 useEffect(()=>{if(!actor)return;let active=true;const requests=generation;queueMicrotask(()=>{
  if(!active)return;setSnapshot(null);setLoading(Boolean(businessId));
  if(key){try{const raw=localStorage.getItem(key);const data=raw?onboardingOperationSchema.parse(JSON.parse(raw)):null;if(data&&(data.expectedActorId!==actor||data.businessId!==businessId))throw Error('ACTOR');setPending(data);}catch{setMessage(c.error);}}
  if(businessId)void load().then(data=>{if(active&&data&&!initialStep)setStep(onboardingStep(data.business,data.workspace));}).catch(()=>{if(active){setMessage(c.error);setLoading(false);}});
 });return()=>{active=false;requests.current++;};},[actor,businessId,key,load,initialStep,c.error]);
 useEffect(()=>{if(businessId&&snapshot&&!loading){const url=new URL(window.location.href);if(url.pathname!=='/onboarding'||url.searchParams.get('businessId')===businessId&&url.searchParams.get('step')===String(step))return;url.searchParams.set('businessId',businessId);url.searchParams.set('step',String(step));window.history.replaceState(window.history.state,'',url);}},[businessId,snapshot,loading,step]);
 function settled(preserveSchedules=false){completed.current++;if(!preserveSchedules)setDirty(false);const next=preserveSchedules?'stay':intent.current;intent.current='stay';if(next==='exit')router.push('/business-hub');else if(next==='continue')setStep(s=>Math.min(7,s+1));}
 async function post(url:string,input:unknown){const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(input)});const result=await response.json();if(!response.ok)throw Error(result.error??'SAVE');return result;}
 async function perform(command:OnboardingOperation){return bookingStorage.withLock!(command.expectedActorId,async()=>{
  if(currentActor.current!==command.expectedActorId)throw Error('ACTOR');
  const storageKey=`rantelio.onboarding.v1:${command.expectedActorId}:${command.businessId}`;
  const raw=localStorage.getItem(storageKey);
  if(raw){const existing=onboardingOperationSchema.parse(JSON.parse(raw));if(existing.requestId!==command.requestId){setPending(existing);throw Error('PENDING');}}
  const clearOwn=()=>{const value=localStorage.getItem(storageKey);if(value&&onboardingOperationSchema.parse(JSON.parse(value)).requestId===command.requestId)localStorage.removeItem(storageKey);};
  localStorage.setItem(storageKey,JSON.stringify(command));setPending(command);
  let receipt;try{receipt=onboardingResultSchema.parse(await post('/api/onboarding',command));}catch(error){
   if(error instanceof Error&&['ONBOARDING_VALIDATION','ONBOARDING_FORBIDDEN','VALIDATION','FORBIDDEN','RESERVATION_CONFLICT'].includes(error.message)){
    clearOwn();setPending(null);
   }
   throw error;
  }
  if(currentActor.current!==command.expectedActorId)return;
  await load(command.businessId,data=>assertPersistedOperation(command,receipt,data.workspace,locale));if(currentActor.current!==command.expectedActorId)return;if(command.action==='schedules')setScheduleVersion(v=>v+1);clearOwn();setPending(null);setMessage(c.saved);notifySuccess(operationSuccess(command.action,command.id),{actor:command.expectedActorId,key:command.requestId});settled(step===5&&command.action!=='schedules');
 });}
 const save:SaveOperation=async build=>{
  if(mutex.current||!actor||!businessId||pending)return;mutex.current=true;setBusy(true);setMessage('');
  try{const input=build();if(input.action==='service'||input.action==='staff'||input.action==='exception'||input.action==='settings'){
   if(input.action==='service'&&input.definition.active&&!input.definition.locationIds.length)throw Error('VALIDATION');
   if(input.action==='staff'&&input.definition.active&&(!input.definition.locationIds.length||!input.definition.serviceIds.length))throw Error('VALIDATION');
   const command=onboardingOperationSchema.parse({action:input.action,businessId,expectedActorId:actor,requestId:crypto.randomUUID(),id:'id' in input?input.id:null,definition:input.action==='settings'?input.settings:input.definition});
   await perform(command);
  }else{try{await post('/api/operations',{...input,businessId});}catch(error){
    if(input.action!=='removeException')throw error;
    const reconciled=await load();if(!reconciled||[...reconciled.workspace.closures,...reconciled.workspace.timeOff].some(row=>row.id===input.id))throw error;
   }await load();setMessage(c.saved);notifySuccess('changesSaved',{actor});settled(step===5);}}
  catch(error){setMessage(onboardingError(error,locale));intent.current='stay';}finally{mutex.current=false;setBusy(false);}
 };
 const saveRecord=async(build:()=>OperationInput)=>{const previous=completed.current;await save(build);return completed.current>previous;};
 async function chooseMode(next:'solo'|'team'){if(!actor||mutex.current)throw Error('BUSY');mutex.current=true;setBusy(true);try{await post('/api/business-setup',{action:'preferences',businessId,expectedActorId:actor,teamMode:next});setMode(next);notifySuccess('changesSaved',{actor});}catch(error){setMessage(onboardingError(error,locale));throw error;}finally{mutex.current=false;setBusy(false);}}
 async function saveBatch(build:()=>ScheduleTarget[]){if(mutex.current||!actor||!businessId||pending)return false;mutex.current=true;setBusy(true);setMessage('');try{const targets=build();if(targets.length)await perform(onboardingOperationSchema.parse({businessId,expectedActorId:actor,requestId:crypto.randomUUID(),id:null,action:'schedules',definition:{targets}}));else settled();return true;}catch(error){setMessage(onboardingError(error,locale));intent.current='stay';return false;}finally{mutex.current=false;setBusy(false);}}
 async function saveProfile(form:FormData){
  if(mutex.current||!actor||pending)return;mutex.current=true;setBusy(true);setMessage('');
  try{
   let id=businessId||createdBusinessId.current;
   // Validate before creating a business; retain the created identity on retry.
   onboardingProfileFromForm(form,step,id||actor,snapshot?.business,locale);
   if(!id){const result=await authAction('onboard',{name:String(form.get('name')??'').trim(),category:String(form.get('categoryId')??'')});if(typeof result.data!=='string')throw Error('ID');id=result.data;createdBusinessId.current=id;await refresh();}
   if(currentActor.current!==actor)throw Error('ACTOR');
   const profile=onboardingProfileFromForm(form,step,id,snapshot?.business,locale);
   await post('/api/business-profile',{action:'save',businessId:id,profile});
   await load(id,data=>{const field=profileSaveMatches(profile,draftFromBusiness(data.business));if(field)throw new OnboardingValidationError(field,locale==='el'?'Η αποθήκευση δεν επιβεβαιώθηκε. Οι αλλαγές σας διατηρούνται. Δοκιμάστε ξανά.':`The server did not confirm ${field}. Your entries are preserved; retry.`);});
   setBusinessId(id);setMessage(c.saved);notifySuccess('changesSaved',{actor});settled();
  }catch(error){setMessage(onboardingError(error,locale));intent.current='stay';}finally{mutex.current=false;setBusy(false);}
 }

 const b=snapshot?.business,w=snapshot?.workspace;
 const ready=step===1?Boolean(b&&!b.slug.startsWith('pending-')&&b.publicContact.phone.length>=6):step===2?Boolean(b?.location):step===3?Boolean(w?.services.some(s=>s.active&&w.serviceLocations.some(a=>a.service_id===s.id))):step===4?Boolean(w?.staff.some(s=>s.active&&w.staffServices.some(a=>a.staff_id===s.id)&&w.staffLocations.some(a=>a.staff_id===s.id))):step===5?Boolean(w?.locationHours.length&&w.staffHours.length):step===6?Boolean(w?.settings):true;
 function move(next:number){if(!dirty||window.confirm(c.dirty)){setStep(next);setDirty(false);setMessage('');}}
 function finish(next:'continue'|'exit'){
  if(step===7||step<=2&&b&&!canEditBusiness(b)){if(next==='exit')router.push('/business-hub');else setStep(s=>Math.min(7,s+1));return;}
  if(step!==5&&!dirty&&ready){if(next==='exit')router.push('/business-hub');else setStep(s=>Math.min(7,s+1));return;}
 const form=body.current?.querySelector('form');if(form){if(!form.reportValidity()){intent.current='stay';return;}intent.current=next;form.requestSubmit();}else setMessage(c.required);
 }
 async function retry(){if(!pending||mutex.current)return;mutex.current=true;setBusy(true);try{await perform(pending);}catch{setMessage(c.error);}finally{mutex.current=false;setBusy(false);}}
 async function submit(){if(!b||mutex.current)return;mutex.current=true;setBusy(true);try{await post('/api/business-profile',{businessId:b.id,action:'request'});await load(b.id,data=>{if(data.business.status!=='pending')throw Error('PUBLICATION_NOT_CONFIRMED');});await refresh();setMessage(c.submitted);notifySuccess('requestSubmitted',{actor});}catch{await load().catch(()=>{});setMessage(c.error);}finally{mutex.current=false;setBusy(false);}}
 return <><Header/><main id="main" className="page-container onboarding-shell"><div className="page-heading"><h1>{c.title}</h1><Link href="/business-hub">{c.hub}</Link></div>
 <p>{c.step} {step} {c.of} 7</p><progress value={step} max={7} aria-label={`${c.step} ${step} ${c.of} 7`}/><nav className="onboarding-steps" aria-label={c.title}>{c.steps.map((name,i)=><button className="button secondary" key={name} disabled={busy||Boolean(pending)||(!businessId&&i>0)} aria-current={step===i+1?'step':undefined} onClick={()=>move(i+1)}>{i+1}. {name}</button>)}</nav>
 {!businessId&&access?.memberships.some(m=>m.role==='owner')&&<section className="workspace-panel"><h2>{c.choose}</h2>{access.memberships.filter(m=>m.role==='owner').map(m=><p key={m.businessId}><Link href={`/onboarding?businessId=${m.businessId}`}>{m.businessName} — {c.resume}</Link></p>)}</section>}
 <h2>{c.steps[step-1]}</h2>{message&&<p role="status">{message}</p>}{pending&&<section role="alert" className="state-panel"><p>{c.pending}</p><button className="button" disabled={busy} onClick={()=>void retry()}>{c.retry}</button></section>}
 {loading?<p role="status">{t.authWorking}</p>:businessId&&!snapshot?<section className="state-panel"><p>{c.error}</p><button className="button" onClick={()=>{setLoading(true);void load().catch(()=>setLoading(false));}}>{c.retry}</button></section>:<div className="onboarding-body" ref={body} key={`${businessId}:${step}:${step===5?`schedules-${scheduleVersion}`:version}`} onChangeCapture={()=>{if(step<7)setDirty(true);}} onClickCapture={event=>{const target=event.target as HTMLElement;const button=target.closest('button');if(step<7&&button?.closest('form')&&button.type==='button')setDirty(true);}}>
 {step<=2&&<WizardProfile step={step} business={b} categories={categories} locale={locale} disabled={busy||Boolean(pending)||Boolean(b&&!canEditBusiness(b))} save={saveProfile}/>}
 {w&&step>=3&&step<=6&&<><p>{c.details}</p><fieldset disabled={busy||Boolean(pending)} className="onboarding-editor">
 {step===3&&<WizardServices data={w} business={b!} busy={busy||Boolean(pending)} save={saveRecord} locale={locale}/>}
 {step===4&&<WizardTeam data={w} actor={actor!} mode={mode} setMode={chooseMode} busy={busy||Boolean(pending)} save={saveRecord} locale={locale}/>}
 {step===5&&<WizardSchedules data={w} actor={actor!} mode={mode} locale={locale} busy={busy||Boolean(pending)} save={saveRecord} saveBatch={saveBatch}/>}
 {step===6&&<><p>{c.defaultHint}</p><SettingsForm data={w} c={o} busy={busy||Boolean(pending)} save={save}/></>}
 </fieldset></>}
 {step===7&&snapshot&&<WizardReview snapshot={snapshot} locale={locale} busy={busy||Boolean(pending)} submit={submit} edit={move} refresh={load}/>}
 </div>}
 <div className="onboarding-actions"><button className="button secondary" disabled={busy||Boolean(pending)||step===1} onClick={()=>move(step-1)}>{c.back}</button>{step<7&&<button className="button" disabled={busy||Boolean(pending)||loading} onClick={()=>finish('continue')}>{dirty||!ready?c.saveContinue:c.continue}</button>}<button className="button secondary" disabled={busy||Boolean(pending)||loading} onClick={()=>finish('exit')}>{c.exit}</button></div>
 </main><Footer/></>;
}
