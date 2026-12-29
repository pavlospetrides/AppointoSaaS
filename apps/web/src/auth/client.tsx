'use client';
import { createContext,use,useCallback,useEffect,useState,useRef } from 'react';
import type { ReactNode } from 'react';
import {usePathname,useRouter} from 'next/navigation';
import { authAccessSchema } from '@rantelio/contracts';
import type { AuthAccess } from '@rantelio/contracts';
import { publicAuthConfig } from '@rantelio/api-client';
import type { MessageKey } from '@rantelio/i18n';
export const authConfigured = Boolean(publicAuthConfig(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,process.env.NEXT_PUBLIC_APP_ENV??'development'));
export async function authAction(action:string,fields:Record<string,unknown> = {}):Promise<{ data?:unknown; message?:MessageKey; recovery?:boolean; actorId?:string; destination?:string }> {
  try {
    const response = await fetch('/auth/actions',{ method:'POST',headers:{ 'Content-Type':'application/json' },body:JSON.stringify({ ...fields,action }),cache:'no-store' });
    const result = await response.json();if (!response.ok) throw new Error(result.error ?? 'authInvalid');return result;
  } catch (error) { throw new Error(error instanceof Error && /^auth[A-Za-z]+$/.test(error.message) ? error.message:'authNetwork'); }
}
const Context = createContext<{ access:AuthAccess | null; loading:boolean; refresh:()=>Promise<void> } | null>(null);
export function AuthProvider({ children }:{ children:ReactNode }) {
  const [access,setAccess] = useState<AuthAccess | null>(null);const [loading,setLoading] = useState(authConfigured);const generation=useRef(0);
  const refresh = useCallback(async()=>{
    const request=++generation.current,controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
    try { const response = await fetch('/auth/session',{ cache:'no-store',signal:controller.signal });const result = await response.json();const parsed = authAccessSchema.safeParse(result.access);if(request===generation.current){if(response.ok&&parsed.success)setAccess(parsed.data);else if(response.status===401||response.status===403||response.ok&&result.access===null)setAccess(null);} }
    catch { /* Retain the last verified actor during a transient refresh failure. */ } finally { clearTimeout(timer);if(request===generation.current)setLoading(false); }
  },[]);
  useEffect(()=>{
    queueMicrotask(()=>void refresh());const activeRefresh = () => { if (document.visibilityState === 'visible') void refresh(); };
    window.addEventListener('focus',activeRefresh);document.addEventListener('visibilitychange',activeRefresh);const timer = window.setInterval(activeRefresh,60000);
    return ()=>{ clearInterval(timer);window.removeEventListener('focus',activeRefresh);document.removeEventListener('visibilitychange',activeRefresh); };
  },[refresh]);
  return <Context value={{ access,loading,refresh }}><ProfessionalResumeBridge/>{children}</Context>;
}
export function useAuth() { const value = use(Context);if (!value) throw new Error('AuthProvider required');return value; }
function ProfessionalResumeBridge(){
 const {access,loading}=useAuth(),path=usePathname(),router=useRouter();const actor=access?.profile.id;
 const initial=useRef(path),checked=useRef(new Set<string>());const [failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  if(initial.current!=='/'||loading||!actor||path!=='/'||checked.current.has(actor))return;
  let active=true;
  void (async()=>{
   if(localStorage.getItem(`rantelio.mode:${actor}`)==='customer'){checked.current.add(actor);return;}
   const result=await authAction('destination',{expectedActorId:actor});
   if(!active)return;if(!result.destination)throw Error('authNetwork');checked.current.add(actor);setFailed(false);
   if(result.destination!=='/account')router.replace(result.destination);
  })().catch(()=>{if(active)setFailed(true);});
  return()=>{active=false;};
 },[actor,loading,path,router,attempt]);
 return failed?<aside role="alert"><p>Business setup could not be restored. / Δεν έγινε επαναφορά της ρύθμισης επιχείρησης.</p><button onClick={()=>{setFailed(false);setAttempt(v=>v+1);}}>Retry / Δοκιμάστε ξανά</button></aside>:null;
}
