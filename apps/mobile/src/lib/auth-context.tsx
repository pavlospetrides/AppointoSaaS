import {createContext,use,useCallback,useEffect,useRef,useState} from 'react';
import type {ReactNode} from 'react';
import {AppState} from 'react-native';
import {authAccessSchema} from '@rantelio/contracts';
import type {AuthAccess} from '@rantelio/contracts';
import {clearBusinessCardCache} from './business-card-cache';
import {authClient} from './auth-client';
import {nativeActorChanged} from './native-mode';
import {nativeDiagnostic} from './native-diagnostics';
export const authValidationTimeout=15000;
type Status='restoring'|'authenticated'|'revalidating'|'offline'|'signedOut'|'revoked';
const Context=createContext<{access:AuthAccess|null;loading:boolean;revalidating:boolean;status:Status;recovery:boolean;setRecovery:(value:boolean)=>void;refresh:()=>Promise<void>;networkError:boolean}|null>(null);
function definitive(error:{status?:number;code?:string;name?:string}|null){return Boolean(error&&(error.status===401||error.status===403||error.name==='AuthSessionMissingError'||['session_not_found','session_expired','refresh_token_not_found','refresh_token_already_used','bad_jwt'].includes(error.code??'')));}
export function AuthProvider({children}:{children:ReactNode}){
 const [access,setAccess]=useState<AuthAccess|null>(null),[loading,setLoading]=useState(Boolean(authClient)),[revalidating,setRevalidating]=useState(false),[status,setStatus]=useState<Status>(authClient?'restoring':'signedOut'),[recovery,setRecovery]=useState(false),[networkError,setNetworkError]=useState(false);
 const generation=useRef(0),saved=useRef<AuthAccess|null>(null),alive=useRef(true),signedOut=useRef(false),cancellations=useRef(new Set<()=>void>());
 const invalidate=useCallback((reason:'signedOut'|'revoked')=>{saved.current=null;nativeActorChanged(null);clearBusinessCardCache();setAccess(null);setRecovery(false);setNetworkError(false);setStatus(reason);setLoading(false);setRevalidating(false);nativeDiagnostic('access-cleared',{generation:generation.current,reason});},[]);
 const refresh=useCallback(async()=>{
  if(!authClient||!alive.current||signedOut.current)return;const request=++generation.current;
  setLoading(!saved.current);setRevalidating(Boolean(saved.current));setStatus(saved.current?'revalidating':'restoring');nativeDiagnostic('refresh-start',{generation:request,memberships:saved.current?.memberships.length??0});
  const bounded=async<T,>(promise:PromiseLike<T>):Promise<T>=>{
   let timer:ReturnType<typeof setTimeout>|undefined,cancel=()=>{};
   try{return await Promise.race([Promise.resolve(promise),new Promise<never>((_,reject)=>{cancel=()=>reject(Error('STALE_AUTH'));cancellations.current.add(cancel);timer=setTimeout(()=>reject(Error('AUTH_TIMEOUT')),authValidationTimeout);})]);}finally{clearTimeout(timer);cancellations.current.delete(cancel);}
  };
  const current=()=>alive.current&&request===generation.current;
  const offline=(reason:string)=>{if(current()){setNetworkError(true);setStatus('offline');nativeDiagnostic('refresh-recoverable',{generation:request,reason});}};
  try{
   const {data:{user},error}=await bounded(authClient.auth.getUser());if(!current())return;
   if(error){if(definitive(error))invalidate('revoked');else offline('identity-unavailable');return;}
   if(!user?.email_confirmed_at){invalidate('revoked');return;}
   if(saved.current&&saved.current.profile.id!==user.id){saved.current=null;setAccess(null);clearBusinessCardCache();setLoading(true);}
   nativeActorChanged(user.id);
   const result=await bounded(authClient.rpc('get_my_access'));if(!current())return;
   if(result.error){if(['42501','PGRST301','PGRST303'].includes(result.error.code))invalidate('revoked');else offline('access-unavailable');return;}
   const parsed=authAccessSchema.safeParse(result.data);if(!parsed.success){offline('access-contract');return;}
   if(parsed.data.profile.id!==user.id){invalidate('revoked');return;}
   if(saved.current&&JSON.stringify(saved.current.memberships)!==JSON.stringify(parsed.data.memberships))clearBusinessCardCache();
   saved.current=parsed.data;setAccess(parsed.data);setNetworkError(false);setStatus('authenticated');nativeDiagnostic('refresh-accepted',{generation:request,memberships:parsed.data.memberships.length});
  }catch{offline('request-failed');}finally{if(current()){setLoading(false);setRevalidating(false);}}
 },[invalidate]);
 useEffect(()=>{
  alive.current=true;nativeActorChanged(saved.current?.profile.id??null);if(!authClient)return;
  let pending:ReturnType<typeof setTimeout>|undefined;
  const {data:{subscription}}=authClient.auth.onAuthStateChange((event,session)=>{
   clearTimeout(pending);nativeDiagnostic('auth-event',{reason:event,generation:generation.current});
   if(event==='SIGNED_OUT'){signedOut.current=true;++generation.current;for(const cancel of cancellations.current)cancel();invalidate('signedOut');return;}
   if(event==='SIGNED_IN'||event==='PASSWORD_RECOVERY'||event==='INITIAL_SESSION'&&session)signedOut.current=false;
   const nextActor=session?.user.id;
   if(nextActor&&saved.current&&nextActor!==saved.current.profile.id){++generation.current;invalidate('signedOut');nativeActorChanged(nextActor);setLoading(true);}
   if(event==='PASSWORD_RECOVERY')setRecovery(true);
   else if(event==='SIGNED_IN'||event==='INITIAL_SESSION')setRecovery(false);
   const expected=++generation.current;pending=setTimeout(()=>{if(alive.current&&generation.current===expected)void refresh();},0);
  });
  const update=(state:string|null|undefined)=>{if(!alive.current)return;if(state==='active'){authClient!.auth.startAutoRefresh();void refresh();}else authClient!.auth.stopAutoRefresh();};
  const boot=generation.current;queueMicrotask(()=>{if(alive.current&&generation.current===boot&&AppState.currentState==='active'){authClient!.auth.startAutoRefresh();void refresh();}});
  const listener=AppState.addEventListener('change',update),cancelled=cancellations.current,counter=generation;
  return()=>{alive.current=false;++counter.current;clearTimeout(pending);for(const cancel of cancelled)cancel();cancelled.clear();subscription.unsubscribe();listener.remove();authClient!.auth.stopAutoRefresh();};
 },[refresh,invalidate]);
 return <Context value={{access,loading,revalidating,status,recovery,setRecovery,refresh,networkError}}>{children}</Context>;
}
export function useAuth(){const value=use(Context);if(!value)throw Error('AuthProvider required');return value;}
