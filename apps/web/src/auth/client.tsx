'use client';
import { createContext,use,useCallback,useEffect,useState,useRef } from 'react';
import type { ReactNode } from 'react';
import { authAccessSchema } from '@rantelio/contracts';
import type { AuthAccess } from '@rantelio/contracts';
import { publicAuthConfig } from '@rantelio/api-client';
import type { MessageKey } from '@rantelio/i18n';
export const authConfigured = Boolean(publicAuthConfig(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,process.env.NEXT_PUBLIC_APP_ENV??'development'));
export async function authAction(action:string,fields:Record<string,unknown> = {}):Promise<{ data?:unknown; message?:MessageKey; recovery?:boolean }> {
  try {
    const response = await fetch('/auth/actions',{ method:'POST',headers:{ 'Content-Type':'application/json' },body:JSON.stringify({ ...fields,action }),cache:'no-store' });
    const result = await response.json();if (!response.ok) throw new Error(result.error ?? 'authInvalid');return result;
  } catch (error) { throw new Error(error instanceof Error && /^auth[A-Za-z]+$/.test(error.message) ? error.message:'authNetwork'); }
}
const Context = createContext<{ access:AuthAccess | null; loading:boolean; refresh:()=>Promise<void> } | null>(null);
export function AuthProvider({ children }:{ children:ReactNode }) {
  const [access,setAccess] = useState<AuthAccess | null>(null);const [loading,setLoading] = useState(authConfigured);const generation=useRef(0);
  const refresh = useCallback(async()=>{
    const request=++generation.current;
    try { const response = await fetch('/auth/session',{ cache:'no-store' });const result = await response.json();const parsed = authAccessSchema.safeParse(result.access);if(request===generation.current)setAccess(response.ok && parsed.success ? parsed.data:null); }
    catch { if(request===generation.current)setAccess(null); } finally { if(request===generation.current)setLoading(false); }
  },[]);
  useEffect(()=>{
    queueMicrotask(()=>void refresh());const activeRefresh = () => { if (document.visibilityState === 'visible') void refresh(); };
    window.addEventListener('focus',activeRefresh);document.addEventListener('visibilitychange',activeRefresh);const timer = window.setInterval(activeRefresh,60000);
    return ()=>{ clearInterval(timer);window.removeEventListener('focus',activeRefresh);document.removeEventListener('visibilitychange',activeRefresh); };
  },[refresh]);
  return <Context value={{ access,loading,refresh }}>{children}</Context>;
}
export function useAuth() { const value = use(Context);if (!value) throw new Error('AuthProvider required');return value; }
