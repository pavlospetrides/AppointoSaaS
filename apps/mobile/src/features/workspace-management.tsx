import {notifySuccess} from '@rantelio/api-client/feedback';
import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {businessCalendarRequest,BookingError,managementMarkerKey,managementMarkerSchema} from '@rantelio/api-client';
import {managementRecoverySchema} from '@rantelio/contracts';
import type {BusinessCalendarRequest,ManagementIntent,ManagementRecovery} from '@rantelio/contracts';
import {Action,Label,Notice,Panel,Row} from '../components/ui';
import {authClient} from '../lib/auth-client';
import {bookingStorage,bookingTransport,bookingRequestKey} from '../lib/booking-client';
import {usePreview} from '../lib/preview-context';
import {useBusinessWorkspace} from './workspace-context';
import {workspaceCopy} from './workspace-copy';
export function useWorkspaceManagement(){
 const ws=useBusinessWorkspace(),scope=`${ws.actor}:${ws.businessId}`,current=useRef(scope),alive=useRef(true),lock=useRef(false),settled=useRef<string|null>(null);
 useLayoutEffect(()=>{current.current=scope;},[scope]);useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const [record,setRecord]=useState<{scope:string;raw:string|null;recovery:ManagementRecovery;corrupt:boolean}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const valid=()=>alive.current&&current.current===scope;
 const call=useCallback(async(q:BusinessCalendarRequest)=>{if(!authClient)throw new BookingError('UNAUTHENTICATED');const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);try{return await businessCalendarRequest(authClient,q,controller.signal);}finally{clearTimeout(timer);}},[]);
 const identity={businessId:ws.businessId,expectedActorId:ws.actor},storageKey=managementMarkerKey(ws.actor);
 const inspect=useCallback(async()=>{
  const raw=await bookingStorage.getItem(managementMarkerKey(ws.actor));let marker:ReturnType<typeof managementMarkerSchema.parse>|null=null;
  if(raw)try{const parsed=managementMarkerSchema.parse(JSON.parse(raw));if(parsed.actorId===ws.actor)marker=parsed;}catch{/* Retain corrupt bytes for explicit settlement. */}
  let recovery=managementRecoverySchema.parse(await call({operation:'inspect',businessId:ws.businessId,expectedActorId:ws.actor,...(marker?{id:marker.id,expectedToken:marker.token}:{})}));
  const corrupt=raw!==null&&!marker;if(corrupt&&settled.current!==`${raw}:${recovery.token}`)recovery={...recovery,state:'unresolved'};
  else if(corrupt&&recovery.state==='empty')recovery={...recovery,state:'retired'};
  const value={scope,raw,recovery,corrupt};if(alive.current&&current.current===scope){setRecord(value);if(recovery.state==='recorded'&&recovery.intent?.result&&'id' in recovery.intent.result)notifySuccess('bookingUpdated',{actor:ws.actor,key:`${scope}:${recovery.intent.id}:${'version' in recovery.intent.result?recovery.intent.result.version:0}`});}return value;
 },[ws.actor,ws.businessId,scope,call]);
 useEffect(()=>{if(ws.role==='staff')return;void inspect().catch(()=>{if(alive.current)setError('TEMPORARY_FAILURE');});},[inspect,ws.role]);
 const exclusive=async(task:()=>Promise<void>)=>{
  if(lock.current||ws.role==='staff')return;lock.current=true;setBusy(true);setError('');
  try{const run=async()=>{if(!valid()||await bookingTransport.verifyUser()!==ws.actor)throw new BookingError('UNAUTHENTICATED');await task();};if(bookingStorage.withLock)await bookingStorage.withLock(ws.actor,run);else await run();}
  catch(e){if(valid()){setError(e instanceof Error?e.message:'TEMPORARY_FAILURE');await inspect().catch(()=>{});}}
  finally{lock.current=false;if(valid())setBusy(false);}
 };
 const run=async(id:string)=>{await call({operation:'run',...identity,id});if(valid()){await ws.refresh();await inspect();}};
 const submit=(intent:ManagementIntent)=>exclusive(async()=>{
  const state=await inspect();if(!valid()||state.recovery.state!=='empty'||state.raw!==null)throw new BookingError('IDEMPOTENCY_CONFLICT');
  const id=bookingRequestKey(),raw=JSON.stringify(managementMarkerSchema.parse({version:1,id,actorId:ws.actor,businessId:ws.businessId,token:state.recovery.token}));
  await bookingStorage.setItem(storageKey,raw);if(await bookingStorage.getItem(storageKey)!==raw)throw new BookingError('TEMPORARY_FAILURE');
  const prepared=await call({operation:'prepare',input:{...identity,intentId:id,intent,expectedToken:state.recovery.token}});if(prepared!==id)throw new BookingError('TEMPORARY_FAILURE');if(valid())await run(id);
 });
 const action=(operation:'inspect'|'run'|'settle'|'acknowledge')=>exclusive(async()=>{
  const reviewed=record?.scope===scope?record:null,state=await inspect();if(!valid()||operation==='inspect')return;
  if(!reviewed||reviewed.raw!==state.raw||JSON.stringify(reviewed.recovery)!==JSON.stringify(state.recovery))throw new BookingError('IDEMPOTENCY_CONFLICT');
  if(operation==='run'){if(state.corrupt||!state.recovery.intent)throw new BookingError('IDEMPOTENCY_CONFLICT');await run(state.recovery.intent.id);return;}
  if(operation==='settle'){const result=managementRecoverySchema.parse(await call({operation,...identity,expectedToken:state.recovery.token}));settled.current=`${state.raw}:${result.token}`;}
  else{
   if(!['recorded','retired','other_workspace'].includes(state.recovery.state))throw new BookingError('IDEMPOTENCY_CONFLICT');
   if(state.recovery.recoveryId&&(state.recovery.intent||state.recovery.state==='other_workspace'))await call({operation,...identity,id:state.recovery.recoveryId});
   if(await bookingStorage.getItem(storageKey)!==state.raw)throw new BookingError('IDEMPOTENCY_CONFLICT');await bookingStorage.removeItem(storageKey);settled.current=null;
  }
  await inspect();
 });
 const recovery=record?.scope===scope?record.recovery:null;
 return {busy,error,recovery,submit,action,blocked:busy||!recovery||recovery.state!=='empty'};
}
export function WorkspaceRecovery({management:m}:{management:ReturnType<typeof useWorkspaceManagement>}){
 const {locale,t}=usePreview(),c=workspaceCopy[locale],key=`bookingError_${m.error}` as keyof typeof t;
 if(!m.error&&m.recovery?.state==='empty')return null;
 return <Panel>{Boolean(m.error)&&<Notice>{key in t?t[key]:c.error}</Notice>}<Label>{c.pending}</Label>{m.recovery?.intent?.result&&'reference' in m.recovery.intent.result&&<Label>{m.recovery.intent.result.reference}</Label>}<Row><Action title={c.refresh} secondary disabled={m.busy} onPress={()=>void m.action('inspect')}/>{m.recovery?.state==='unresolved'&&m.recovery.intent&&<Action title={c.recover} disabled={m.busy} onPress={()=>void m.action('run')}/>}<Action title={c.settle} disabled={m.busy||!m.recovery||m.recovery.state==='empty'} secondary onPress={()=>void m.action('settle')}/><Action title={c.acknowledge} disabled={m.busy||!m.recovery||!['recorded','retired','other_workspace'].includes(m.recovery.state)} onPress={()=>void m.action('acknowledge')}/></Row></Panel>;
}
