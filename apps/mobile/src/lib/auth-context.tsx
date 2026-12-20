import { createContext,use,useCallback,useEffect,useRef,useState } from 'react';
import type { ReactNode } from 'react';
import { AppState } from 'react-native';
import { authAccessSchema } from '@rantelio/contracts';
import type { AuthAccess } from '@rantelio/contracts';
import {clearBusinessCardCache} from './business-card-cache';
import { authClient } from './auth-client';
const Context = createContext<{ access:AuthAccess | null; loading:boolean; recovery:boolean; setRecovery:(value:boolean)=>void; refresh:()=>Promise<void>; networkError:boolean } | null>(null);
export function AuthProvider({ children }:{ children:ReactNode }) {
  const [access,setAccess] = useState<AuthAccess | null>(null);const [loading,setLoading] = useState(Boolean(authClient));const [recovery,setRecovery] = useState(false);const [networkError,setNetworkError] = useState(false);const generation = useRef(0);
  const refresh = useCallback(async()=>{
    const request = ++generation.current;
    if (!authClient) return;
    try {
      const { data:{ user },error } = await authClient.auth.getUser();
      if (request !== generation.current) return;
      if (error || !user?.email_confirmed_at) { clearBusinessCardCache();setAccess(null);setNetworkError(Boolean(error && !error.status));return; }
      const result = await authClient.rpc('get_my_access');const parsed = authAccessSchema.safeParse(result.data);
      if (request === generation.current) { if(result.error||!parsed.success)clearBusinessCardCache();setAccess(!result.error && parsed.success ? parsed.data:null);setNetworkError(Boolean(result.error && result.error.code !== '42501')); }
    } catch { if (request === generation.current) { clearBusinessCardCache();setAccess(null);setNetworkError(true); } } finally { if (request === generation.current) setLoading(false); }
  },[]);
  useEffect(()=>{
    if (!authClient) return;
    let active = true;
    let pending:ReturnType<typeof setTimeout> | undefined;
    const { data:{ subscription } } = authClient.auth.onAuthStateChange((event)=>{
      clearTimeout(pending);
      if (event === 'SIGNED_OUT') { ++generation.current;clearBusinessCardCache();setAccess(null);setRecovery(false);setLoading(false); }
      else {
        const expected = ++generation.current;
        setLoading(true);
        if (event === 'PASSWORD_RECOVERY') setRecovery(true);
        else if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') setRecovery(false);
        // A later logout/sign-in or explicit validation invalidates this queued event.
        pending = setTimeout(()=>{if (active && generation.current === expected) void refresh();},0);
      }
    });
    const update = (state:string | null | undefined) => { if (state === 'active') { authClient!.auth.startAutoRefresh();void refresh(); } else authClient!.auth.stopAutoRefresh(); };
    queueMicrotask(()=>{if (active) update(AppState.currentState);});const listener = AppState.addEventListener('change',update);
    const invalidate = ()=>{ ++generation.current; };
    return ()=>{ active = false;clearTimeout(pending);invalidate();subscription.unsubscribe();listener.remove();authClient!.auth.stopAutoRefresh(); };
  },[refresh]);
  return <Context value={{ access,loading,recovery,setRecovery,refresh,networkError }}>{children}</Context>;
}
export function useAuth() { const value = use(Context);if (!value) throw new Error('AuthProvider required');return value; }
