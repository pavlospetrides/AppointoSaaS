import {useEffect,useRef,useState} from 'react';
import {bookingConfirmationSchema,pendingBookingIntentSchema} from '@rantelio/contracts';
import type {BookingConfirmation,BookingRecoveryResult,PendingBookingIntent} from '@rantelio/contracts';
import {BookingError} from './booking';
import {clearBookingRecovery,readBookingRecovery,writePendingIntent} from './customer-booking';
import type {IntentStorage,StoredBookingRecovery} from './customer-booking';
import type {BookingTransport} from './customer-react';
type Issue='uncertain'|'conflict'|'corrupt'|'unavailable'|'rejected'|null;
type State={owner:string|null;ready:boolean;record:StoredBookingRecovery|null;issue:Issue;error:string|null;confirmation:BookingConfirmation|null;review:{raw:string;result:BookingRecoveryResult}|null};
const locks=new Set<string>();
const issueFor=(r:StoredBookingRecovery|null):Issue=>r?.kind==='corrupt'?'corrupt':r?'uncertain':null;
const resolved=(r:BookingRecoveryResult)=>['recorded','recorded_private','retired','settled'].includes(r.state);
const identity=(r:StoredBookingRecovery)=>r.kind==='pending'?{operation:r.intent.operation,idempotencyKey:r.intent.payload.idempotencyKey,expectedRecoveryToken:r.intent.payload.expectedRecoveryToken??null}:null;

/** Inspection, settlement, byte-exact acknowledgment and dispatch share one lock. */
export function usePendingBooking(transport:BookingTransport,storage:IntentStorage,userId:string|null){
 const [state,setState]=useState<State>({owner:null,ready:false,record:null,issue:null,error:null,confirmation:null,review:null});
 const [busy,setBusy]=useState(false);const lock=useRef(false);const currentUser=useRef(userId);currentUser.current=userId;
 const current=()=>Boolean(userId&&currentUser.current===userId);
 useEffect(()=>{let active=true;void (async()=>{
  let record:StoredBookingRecovery|null=null;let error:string|null=null;let issue:Issue=null;
  try{if(userId)record=await readBookingRecovery(storage,userId);issue=issueFor(record);}catch{error='TEMPORARY_FAILURE';issue='unavailable';}
  if(active)setState({owner:userId,ready:true,record,issue,error,confirmation:null,review:null});
 })();return ()=>{active=false;};},[userId,storage]);
 async function exclusive<T>(task:()=>Promise<T>):Promise<T|null>{
  if(!userId||!current()||lock.current||locks.has(userId)||state.owner!==userId||!state.ready)return null;
  lock.current=true;locks.add(userId);setBusy(true);
  const guarded=async()=>{if(await transport.verifyUser()!==userId)throw new BookingError('UNAUTHENTICATED');if(!current())return null;return task();};
  try{return await (storage.withLock?storage.withLock(userId,guarded):guarded());}
  catch(e){if(current())setState(s=>({...s,error:e instanceof BookingError?e.code:'TEMPORARY_FAILURE'}));return null;}
  finally{lock.current=false;locks.delete(userId);setBusy(false);}
 }
 function loaded(record:StoredBookingRecovery|null){setState(s=>({...s,record,issue:issueFor(record),review:null,error:null,confirmation:null}));}
 async function run(intent?:PendingBookingIntent){return exclusive(async()=>{
  if(state.issue==='conflict'||state.issue==='corrupt')return null;
  let record=await readBookingRecovery(storage,userId!);if(!current())return null;
  if(record?.kind==='corrupt'){loaded(record);return null;}
  let request=record?.intent;
  if(intent){
   let proposed=pendingBookingIntentSchema.parse({...intent,payload:{...intent.payload,expectedActorId:userId,...(request&&'expectedRecoveryToken' in request.payload?{expectedRecoveryToken:request.payload.expectedRecoveryToken}:{})}});
   if(request&&JSON.stringify(request)!==JSON.stringify(proposed)){if(current())setState(s=>({...s,record,issue:'uncertain',error:'IDEMPOTENCY_CONFLICT',review:null}));return null;}
   if(!request){
    const admission=await transport.recovery({mode:'inspect',expectedActorId:userId!,identity:null});if(!current())return null;
    proposed=pendingBookingIntentSchema.parse({...proposed,payload:{...proposed.payload,expectedRecoveryToken:admission.token}});
    await writePendingIntent(storage,userId!,proposed);record=await readBookingRecovery(storage,userId!);
    if(!current())return null;if(!record||record.kind!=='pending')throw new BookingError('TEMPORARY_FAILURE');request=record.intent;
   }
  }
  if(!request||!record)return null;
  if(request.payload.expectedActorId!==userId)throw new BookingError('UNAUTHENTICATED');
  setState(s=>({...s,record,issue:'uncertain',error:null,confirmation:null,review:null}));
  try{
   const result=bookingConfirmationSchema.parse(await transport.submit(request));
   const cleared=await clearBookingRecovery(storage,userId!,record.raw).catch(()=>false);
   if(current())setState(s=>({...s,record:cleared?null:record,issue:cleared?null:'uncertain',error:cleared?null:'TEMPORARY_FAILURE',confirmation:result}));
   return current()?result:null;
  }catch(e){
   // A throttled retry says nothing about an earlier attempt with this saved key.
   const code=e instanceof BookingError?e.code:'TEMPORARY_FAILURE';const definitive=!['TEMPORARY_FAILURE','IDEMPOTENCY_CONFLICT','UNAUTHENTICATED','RATE_LIMITED'].includes(code);
   const cleared=definitive?await clearBookingRecovery(storage,userId!,record.raw).catch(()=>false):false;
   if(current())setState(s=>({...s,record:cleared?null:record,issue:cleared?null:code==='IDEMPOTENCY_CONFLICT'?'conflict':definitive?'rejected':'uncertain',error:code}));return null;
  }
 });}
 async function inspect(mode:'inspect'|'settle'='inspect'){return exclusive(async()=>{
  const record=await readBookingRecovery(storage,userId!);if(!current())return null;if(!record){loaded(null);return null;}
  if(mode==='settle'&&(!state.review||state.review.raw!==record.raw)){loaded(record);return null;}
  const result=await transport.recovery({mode,expectedActorId:userId!,identity:identity(record),...(mode==='settle'?{expectedToken:state.review!.result.token}:{})});
  if(!current())return null;const fresh=await readBookingRecovery(storage,userId!);if(!current())return null;
  if(fresh?.raw!==record.raw){loaded(fresh);return null;}
  setState(s=>({...s,record,issue:issueFor(record),error:null,review:{raw:record.raw,result}}));return result;
 });}
 async function acknowledge(){return exclusive(async()=>{
  const record=await readBookingRecovery(storage,userId!);const proof=state.review;
  if(!current()||!record||!proof||record.raw!==proof.raw||!resolved(proof.result)){if(current())loaded(record);return false;}
  // Recheck the live actor at the server immediately before local cleanup.
  const result=await transport.recovery({mode:'inspect',expectedActorId:userId!,identity:identity(record)});
  if(!current())return false;
  if(record.kind==='pending'&&!resolved(result)||record.kind==='corrupt'&&(proof.result.state!=='settled'||!result.token))return false;
  const cleared=await clearBookingRecovery(storage,userId!,record.raw);if(current())loaded(await readBookingRecovery(storage,userId!));return cleared;
 });}
 const visible=state.owner===userId&&state.ready;const record=visible?state.record:null;
 return {ready:visible,busy,pending:record?.kind==='pending'?record.intent:null,issue:visible?state.issue:null,error:visible?state.error:null,confirmation:visible?state.confirmation:null,
  blocked:visible?Boolean(record||state.issue==='unavailable'):Boolean(userId),reconciliation:visible?state.review?.result??null:null,canClear:visible&&Boolean(state.review&&resolved(state.review.result)),run,inspect,acknowledge};
}
export type PendingBookingRecovery=ReturnType<typeof usePendingBooking>;
