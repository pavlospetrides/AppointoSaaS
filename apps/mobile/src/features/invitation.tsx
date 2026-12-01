import { useEffect,useRef,useState } from 'react';
import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import { Action,Label,Notice,Page } from '../components/ui';
import { usePreview } from '../lib/preview-context';
import { useAuth } from '../lib/auth-context';
import { authClient } from '../lib/auth-client';
import { AuthScreen } from './auth';
export function InvitationScreen() {
  const { t } = usePreview();const { access,loading,refresh } = useAuth();const url = Linking.useURL();const captured=useRef(false);const [token,setToken]=useState<string | null>(null);const [failed,setFailed]=useState(false);const [busy,setBusy]=useState(false);const [done,setDone]=useState(false);
  useEffect(()=>{
    if (!url || captured.current) return;captured.current=true;
    const parsed=new URL(url);const expected=new URL(Linking.createURL('invitations/accept'));const trusted=parsed.protocol===expected.protocol && parsed.host===expected.host && parsed.pathname===expected.pathname;
    const value=trusted ? new URLSearchParams(parsed.hash.slice(1)).get('token') ?? '':'';
    if (Platform.OS==='web') history.replaceState(null,'','/invitations/accept');
    queueMicrotask(()=>setToken(/^[a-f0-9]{64}$/.test(value) ? value:''));
  },[url]);
  if (!access && token && !loading) return <AuthScreen mode="login" onAuthenticated={()=>void refresh()} />;
  return <Page title={t.authInviteAccept}><Label kind="title">{t.authInviteAccept}</Label>{loading || token===null ? <Label>{t.authRestoring}</Label>:done ? <><Notice>{t.authInviteAccepted}</Notice><Action title={t.authAccount} href="/account" /></>:!token ? <Notice>{t.authInviteInvalid}</Notice>:<Action title={t.authInviteAccept} disabled={busy || !access} onPress={async()=>{setBusy(true);try {const result=await authClient!.rpc('redeem_business_invitation',{raw_token:token});if(result.error)setFailed(true);else {setToken('');setDone(true);await refresh();}}catch{setFailed(true);}finally{setBusy(false);}}} />}{failed && <Notice>{t.authInviteInvalid}</Notice>}</Page>;
}
