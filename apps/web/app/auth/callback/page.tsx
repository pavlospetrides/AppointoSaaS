'use client';
import { useEffect,useRef,useState } from 'react';
import { useRouter } from 'next/navigation';
import { parseAuthCallback,authNextPath } from '@rantelio/api-client';
import { usePreview } from '../../../src/components/preview-context';
import { Header } from '../../../src/components/ui';
import { authAction,useAuth } from '../../../src/auth/client';
export default function Page() {
  const { t } = usePreview();const router = useRouter();const { refresh } = useAuth();
  const verification=useRef<ReturnType<typeof authAction>|null>(null);const [failed,setFailed] = useState(false);const [canRetry,setCanRetry]=useState(false);const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    let active=true;
    if(!verification.current){
      const original=new URL(location.href),callback=parseAuthCallback(location.href,[`${location.origin}/auth/callback`]);history.replaceState(null,'','/auth/callback');
      if(!callback&&(original.search||original.hash)){queueMicrotask(()=>setFailed(true));return;}
      verification.current=callback?authAction('verify',callback):authAction('resumeCallback');
    }
    void verification.current.then(async result=>{
      if(!active)return;
      setCanRetry(true);
      await refresh();if(!active)return;
      const resolved=await authAction('destination',{expectedActorId:result.actorId,next:sessionStorage.getItem('rantelio.booking.return'),recovery:result.recovery});
      if(!resolved.destination)throw Error('authNetwork');
      if(!active)return;
      if(!result.recovery)sessionStorage.removeItem('rantelio.booking.return');router.replace(result.recovery?'/auth/update-password':authNextPath(resolved.destination));router.refresh();
    }).catch(()=>{if(active)setFailed(true);});
    return()=>{active=false;};
  },[refresh,router,attempt]);
  return <><Header /><main id="main" className="page-shell"><h1>{t.authVerify}</h1><p role="status">{failed ? canRetry?t.authNetwork:t.authInvalid:t.authWorking}</p>{failed&&<>{canRetry&&<button className="button" onClick={()=>{setFailed(false);setAttempt(value=>value+1);}}>{t.retry}</button>}<a href="/login">{t.login}</a></>}</main></>;
}
