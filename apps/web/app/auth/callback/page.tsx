'use client';
import { useEffect,useRef,useState } from 'react';
import { useRouter } from 'next/navigation';
import { parseAuthCallback,authNextPath } from '@rantelio/api-client';
import { usePreview } from '../../../src/components/preview-context';
import { Header } from '../../../src/components/ui';
import { authAction,useAuth } from '../../../src/auth/client';
export default function Page() {
  const { t } = usePreview();const router = useRouter();const { refresh } = useAuth();const started = useRef(false);const [failed,setFailed] = useState(false);
  useEffect(()=>{
    if (started.current) return;started.current = true;const callback = parseAuthCallback(location.href,[`${location.origin}/auth/callback`]);history.replaceState(null,'','/auth/callback');
    if (!callback) { queueMicrotask(()=>setFailed(true));return; }
    void authAction('verify',callback).then(async result=>{ await refresh();const destination=authNextPath(sessionStorage.getItem('rantelio.booking.return'));sessionStorage.removeItem('rantelio.booking.return');router.replace(result.recovery ? '/auth/update-password':destination);router.refresh(); }).catch(()=>setFailed(true));
  },[refresh,router]);
  return <><Header /><main id="main" className="page-shell"><h1>{t.authVerify}</h1><p role="status">{failed ? t.authInvalid:t.authWorking}</p></main></>;
}
