'use client';
import {notifySuccess} from '@rantelio/api-client/feedback';
import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {managementRecoverySchema,managementResultSchema} from '@rantelio/contracts';
import type {ManagementIntent,ManagementRecovery,BusinessCalendarRequest} from '@rantelio/contracts';
import {BookingError,readManagementMarker,writeManagementMarker,clearManagementMarker} from '@rantelio/api-client';
import {calendarRequest} from './transport';
import type {CalendarCopy} from './copy';
/** Payloads live only on the server. A contact-free opaque marker precedes prepare. */
export function useManagement(businessId:string,userId:string|null,onCommit:()=>void){
 const [record,setRecord]=useState<{scope:string;raw:string|null;value:ManagementRecovery;corrupt:boolean}|null>(null),[busyScope,setBusyScope]=useState<string|null>(null),[error,setError]=useState(''),[confirmation,setConfirmation]=useState<unknown>(null);
 const lock=useRef(false);
 const notified=useRef(new Set<string>());
 const settled=useRef<{scope:string;raw:string;token:string|null}|null>(null);
 const scope=`${businessId}:${userId}`,busy=busyScope===scope,current=useRef(scope);useLayoutEffect(()=>{current.current=scope;},[scope]);
 const identity={businessId,expectedActorId:userId!};
 const inspect=useCallback(async(signal?:AbortSignal)=>{
  if(!userId)return;const marker=readManagementMarker(window.localStorage,userId),raw=marker?.raw??null,scope=`${businessId}:${userId}`;
  let value=managementRecoverySchema.parse(await calendarRequest({operation:'inspect',businessId,expectedActorId:userId,...(marker?.kind==='pending'?{id:marker.marker.id,expectedToken:marker.marker.token}:{})},signal));
  if(marker?.kind==='corrupt'){
   const resolved=settled.current?.scope===scope&&settled.current.raw===raw&&settled.current.token===value.token;
   value={...value,state:!resolved?'unresolved':value.state==='empty'?'retired':value.state};
  }
  if(current.current===scope&&!signal?.aborted){setRecord({scope,raw,value,corrupt:marker?.kind==='corrupt'});if(value.state==='recorded'&&value.intent?.result&&'id' in value.intent.result){const key=`${scope}:${value.intent.id}:${value.intent.result.id}:${'version' in value.intent.result?value.intent.result.version:0}`;if(!notified.current.has(key)){notified.current.add(key);notifySuccess('bookingUpdated',{actor:userId,key});onCommit();}}}
  return value;
 },[businessId,userId,onCommit]);
 useEffect(()=>{const controller=new AbortController();void inspect(controller.signal).catch(()=>{if(!controller.signal.aborted)setError('TEMPORARY_FAILURE');});return()=>controller.abort();},[inspect]);
 async function exclusive(task:()=>Promise<void>){
  if(lock.current||busy||!userId)return;lock.current=true;setBusyScope(scope);setError('');
  try{
   if(!navigator.locks)throw new BookingError('TEMPORARY_FAILURE');
   await navigator.locks.request(`rantelio.booking.${userId}`,async()=>{
    if(current.current!==scope)return;
    const response=await fetch('/auth/session',{cache:'no-store'});const body=await response.json();
    if(!response.ok||body.access?.profile?.id!==userId)throw new BookingError('UNAUTHENTICATED');
    if(current.current!==scope)return;await task();
   });
  }catch(e){if(current.current===scope){setError(e instanceof BookingError?e.code:'TEMPORARY_FAILURE');if(e instanceof BookingError&&(e.code==='UNAUTHENTICATED'||e.code==='FORBIDDEN')){setRecord(null);setConfirmation(null);}await inspect().catch(()=>{});}}
  finally{lock.current=false;if(current.current===scope)setBusyScope(null);}
 }
 async function run(id:string){
  const result=managementResultSchema.parse(await calendarRequest({operation:'run',...identity,id},AbortSignal.timeout(30000)));
  if(current.current===scope){setConfirmation(result);await inspect();}
 }
 const submit=(intent:ManagementIntent)=>exclusive(async()=>{
  const state=await inspect();if(!state||current.current!==scope)return;
  if(state.state!=='empty'||readManagementMarker(window.localStorage,userId!))throw new BookingError('IDEMPOTENCY_CONFLICT');
  const intentId=crypto.randomUUID();const raw=writeManagementMarker(window.localStorage,userId!,{version:1,id:intentId,actorId:userId!,businessId,token:state.token});
  setRecord({scope,raw,corrupt:false,value:{state:'unresolved',token:state.token,recoveryId:intentId,intent:null}});
  const id=await calendarRequest({operation:'prepare',input:{...identity,intentId,intent,expectedToken:state.token}},AbortSignal.timeout(30000));
  if(id!==intentId)throw new BookingError('TEMPORARY_FAILURE');
  if(current.current===scope)await run(id);
 });
 const recovery=record?.scope===scope?record.value:null;
 const action=(operation:'inspect'|'run'|'settle'|'acknowledge')=>{const reviewed=record?.scope===scope?record:null;return exclusive(async()=>{
  const state=await inspect();if(!state||current.current!==scope)return;
  if(operation==='inspect')return;
  const raw=readManagementMarker(window.localStorage,userId!)?.raw??null;
  if(!reviewed||raw!==reviewed.raw||JSON.stringify(state)!==JSON.stringify(reviewed.value)){setError('IDEMPOTENCY_CONFLICT');return;}
  if(operation==='run'){if(state.intent)await run(state.intent.id);return;}
  if(operation==='settle'){
   const result=managementRecoverySchema.parse(await calendarRequest({operation,...identity,expectedToken:state.token}));
   if(raw!==null)settled.current={scope,raw,token:result.token};
  }
  if(operation==='acknowledge'){
   if(!['recorded','retired','other_workspace'].includes(state.state))throw new BookingError('IDEMPOTENCY_CONFLICT');
   if(state.recoveryId&&(state.intent||state.state==='other_workspace'))await calendarRequest({operation,...identity,id:state.recoveryId});
   if(current.current!==scope)return;
   if(!clearManagementMarker(window.localStorage,userId!,raw))throw new BookingError('IDEMPOTENCY_CONFLICT');
   settled.current=null;
  }
  // With the exact marker cleared, inspect globally: another device may have
  // prepared a different request while this targeted receipt was being reviewed.
  await inspect();
 });};
 return {busy,error,recovery,confirmation,submit,action,corrupt:record?.scope===scope&&record.corrupt,blocked:busy||!recovery||recovery.state!=='empty'};
}
export type Management=ReturnType<typeof useManagement>;
export function ManagementRecoveryPanel({management:m,c,staff=[]}:{management:Management;c:CalendarCopy;staff?:{id:string;public_name:string}[]}){
 const state=m.recovery;
 const result=state?.intent?.result,providerId=result&&'staffId' in result?result.staffId:null;
 return <section className="workspace-panel recovery-panel" aria-label={c.pending}><h2>{c.pending}</h2>
 {m.error&&<p role="alert">{m.error==='UNAUTHENTICATED'?c.unauthenticated:m.error==='FORBIDDEN'?c.forbidden:m.error==='TEMPORARY_FAILURE'?c.unresolved:c.conflict}</p>}
 {m.corrupt&&<p role="alert">{c.corruptRecovery}</p>}
 {!state&&<button className="button secondary" disabled={m.busy} onClick={()=>void m.action('inspect')}>{c.inspect}</button>}
 {!state?<p>{c.loading}</p>:<><p>{state.state==='empty'?c.emptyRecovery:c[state.state]}</p>{result&&'reference' in result&&<p>{c.reference}: <strong>{result.reference}</strong> · {staff.find(s=>s.id===providerId)?.public_name??c.staff}</p>}
 <div className="row wrap"><button className="button secondary" disabled={m.busy} onClick={()=>void m.action('inspect')}>{c.inspect}</button>
 {state.state==='unresolved'&&state.intent&&!m.corrupt&&<button className="button" disabled={m.busy} onClick={()=>void m.action('run')}>{c.run}</button>}
 {state.state!=='empty'&&<><button className="button secondary" disabled={m.busy} onClick={()=>{if(window.confirm(c.settleHint))void m.action('settle');}}>{c.settle}</button><button className="button secondary" disabled={m.busy||state.state==='unresolved'} onClick={()=>void m.action('acknowledge')}>{c.acknowledge}</button></>}</div></>}
 </section>;
}
export type CalendarRead=(input:BusinessCalendarRequest,signal?:AbortSignal)=>Promise<unknown>;
