import {savedModeDestination,customerHome} from './professional-resume';
import {AccountSettings} from './customer-account';
import { useEffect,useRef,useState,useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import { Redirect,useRouter,useLocalSearchParams } from 'expo-router';
import { authFailure,parseAuthCallback,authNextPath,registrationMetadata } from '@rantelio/api-client';
import {bookingStorage} from '../lib/booking-client';
import type { MessageKey } from '@rantelio/i18n';
import { Action,Chip,Field,Label,Notice,Page,Panel,Row } from '../components/ui';
import { usePreview } from '../lib/preview-context';
import { authClient } from '../lib/auth-client';
import {removePushDevice} from '../lib/native-push';
import { useAuth } from '../lib/auth-context';

export function AuthScreen({ mode,onAuthenticated }:{ mode:'login' | 'register' | 'recovery' | 'updatePassword';onAuthenticated?:()=>void }) {
  const { t,locale } = usePreview();const { access,refresh,recovery,setRecovery } = useAuth();const router = useRouter();
  const hydrated=useSyncExternalStore(()=>()=>{},()=>true,()=>false);
  const {next}=useLocalSearchParams<{next?:string}>();
  const [email,setEmail] = useState('');const [password,setPassword] = useState('');const [name,setName] = useState('');const [owner,setOwner] = useState(false);const [busy,setBusy] = useState(false);const [message,setMessage] = useState<MessageKey | null>(null);
  async function submit() {
    if (!authClient) return;setBusy(true);setMessage(null);
    try {
      const callback = Linking.createURL('auth/callback');
      if(next)await bookingStorage.setItem('rantelio.booking.return',authNextPath(next));
      if (mode === 'login') {
        if(access)await removePushDevice(access.profile.id);
        const { data,error } = await authClient.auth.signInWithPassword({ email:email.trim(),password });if (error) throw error;
        const returnTo=next??await bookingStorage.getItem('rantelio.booking.return');await refresh();
        const destination=await savedModeDestination(data.user.id,returnTo);
        if(onAuthenticated)onAuthenticated();else router.replace(destination);await bookingStorage.removeItem('rantelio.booking.return');
      }
      if (mode === 'register') { const metadata=registrationMetadata(owner?'professional':'customer',name,locale);const { error } = await authClient.auth.signUp({ email:email.trim(),password,options:{ emailRedirectTo:callback,data:metadata } });if (error) throw error;setMessage('authCheckVerification'); }
      if (mode === 'recovery') { const { error } = await authClient.auth.resetPasswordForEmail(email.trim(),{ redirectTo:callback });if (error) throw error;setMessage('authRecoveryRequested'); }
      if (mode === 'updatePassword') { if (!recovery) { setMessage('authForbidden');return; }const { error } = await authClient.auth.updateUser({ password });if (error) throw error;setRecovery(false);await authClient.auth.signOut({ scope:'local' });router.replace('/login'); }
    } catch (error) { setMessage(error instanceof Error&&['authInvalid','authNetwork','authSessionExpired'].includes(error.message)?error.message as MessageKey:authFailure(error as { code?:string;status?:number })); } finally { setBusy(false); }
  }
  const title = mode === 'login' ? t.loginTitle:mode === 'register' ? t.registerTitle:mode === 'recovery' ? t.forgot:t.authUpdatePassword;
  return <Page title={title} synthetic={false}><Label kind="headline" accessibilityRole="header">{title}</Label><Notice>{authClient ? t.authIntro:t.authConfigMissing}</Notice>{mode === 'register' && <><Field editable={hydrated&&!busy} label={t.name} value={name} onChangeText={setName} maxLength={100} autoComplete="name" /><Row><Chip title={t.authCustomerSignup} selected={!owner} onPress={()=>setOwner(false)} /><Chip title={t.authOwnerSignup} selected={owner} onPress={()=>setOwner(true)} /></Row>{owner && <Notice>{t.authDraftExplanation}</Notice>}</>}{mode !== 'updatePassword' && <Field editable={hydrated&&!busy} label={t.email} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" maxLength={254} />}{mode !== 'recovery' && <Field editable={hydrated&&!busy} label={mode === 'updatePassword' ? t.authNewPassword:t.password} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete={mode === 'login' ? 'current-password':'new-password'} maxLength={128} />}<Action title={busy ? t.authWorking:!authClient ? t.authDisabled:mode === 'login' ? t.login:mode === 'register' ? t.register:mode === 'recovery' ? t.forgot:t.authUpdatePassword} onPress={()=>void submit()} disabled={!hydrated || !authClient || busy || (mode !== 'recovery' && password.length < 8) || (mode !== 'updatePassword' && !email.includes('@')) || (mode === 'updatePassword' && !recovery)} />{message && <Label accessibilityLiveRegion="polite">{t[message]}</Label>}{owner && message === 'authCheckVerification' && <Action title={t.authOnboarding} href="/onboarding" secondary />}{mode !== 'updatePassword' && <><Action title={mode === 'login' ? t.register:t.login} href={mode === 'login' ? '/register':'/login'} secondary /><Action title={t.forgot} href="/recovery" secondary /></>}</Page>;
}
export function AuthCallback() {
  const url = Linking.useURL();const verification = useRef<Promise<{actorId:string;recovery:boolean}>|null>(null);const { t } = usePreview();const { refresh,setRecovery,recovery } = useAuth();const router = useRouter();const [failed,setFailed] = useState(false);const [canRetry,setCanRetry]=useState(false);const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    if(!url)return;if(!authClient){queueMicrotask(()=>setFailed(true));return;}let active=true;
    if(!verification.current){
      const expectedCallbacks=[Linking.createURL('auth/callback'),'rantelio-dev://auth/callback'];const parsed=parseAuthCallback(url,expectedCallbacks);
      if(Platform.OS==='web')history.replaceState(null,'','/auth/callback');
      if(!parsed){
        let tokenless=false;try{const value=new URL(url);tokenless=!value.search&&!value.hash&&expectedCallbacks.some(base=>{const target=new URL(base);return target.protocol===value.protocol&&target.host===value.host&&target.pathname===value.pathname;});}catch{/* Invalid callbacks never resume. */}
        if(!tokenless){queueMicrotask(()=>setFailed(true));return;}
      }
      verification.current=(async()=>{
        if(!parsed){const {data:{user},error}=await authClient!.auth.getUser();if(error||!user?.email_confirmed_at)throw Error('authInvalid');return {actorId:user.id,recovery};}
        const result=parsed.code?await authClient!.auth.exchangeCodeForSession(parsed.code):await authClient!.auth.verifyOtp({token_hash:parsed.tokenHash!,type:parsed.type});
        if(result.error||!result.data.user)throw Error('authInvalid');
        return {actorId:result.data.user.id,recovery:parsed.code?'redirectType' in result.data&&result.data.redirectType==='recovery':parsed.type==='recovery'};
      })();
    }
    void verification.current.then(async result=>{
      if(!active)return;setCanRetry(true);setRecovery(result.recovery);
      await refresh();if(!active)return;
      const returnTo=await bookingStorage.getItem('rantelio.booking.return');
      const destination=await savedModeDestination(result.actorId,returnTo,result.recovery);
      if(!active)return;router.replace(destination);if(!result.recovery)await bookingStorage.removeItem('rantelio.booking.return');
    }).catch(()=>{if(active)setFailed(true);});
    return()=>{active=false;};
  },[url,refresh,router,setRecovery,recovery,attempt]);
  return <Page title={t.authVerify} synthetic={false}><Label accessibilityLiveRegion="polite">{failed ? canRetry?t.authNetwork:t.authInvalid:t.authWorking}</Label>{failed&&<>{canRetry&&<Action title={t.retry} onPress={()=>{setFailed(false);setAttempt(value=>value+1);}}/>}<Action title={t.login} href="/login" secondary/></>}</Page>;
}
export function AccountScreen() {
  const { access,loading,networkError,refresh } = useAuth();const { t } = usePreview();const [error,setError] = useState(false);const router = useRouter();
  if (loading) return <Page title={t.authAccount} synthetic={false}><Label>{t.authRestoring}</Label></Page>;
  if (networkError) return <Page title={t.authAccount} synthetic={false}><Notice>{t.authNetwork}</Notice><Action title={t.retry} onPress={()=>void refresh()} /></Page>;
  if (!access) return <Redirect href="/login" />;
  return <Page title={t.authAccount} synthetic={false}><Label kind="headline">{access.profile.displayName}</Label><Label>{t.authSignedIn}</Label><Action title={t.home} onPress={()=>customerHome(router)} secondary/><Action title={t.authMemberships} href="/business-hub" secondary/><AccountSettings/><Panel><Label kind="title">{t.authMemberships}</Label>{access.memberships.map(member=><Label key={member.businessId}>{member.businessName} · {member.role === 'owner' ? t.authOwner:member.role === 'manager' ? t.authManager:t.authStaff}</Label>)}{!access.memberships.length && <Label>{t.authNoBusinesses}</Label>}</Panel><Action title={t.authOnboarding} href="/onboarding" />{access.memberships.length>0&&<Action title={t.workspace} href="/business-hub" secondary/>}<Action title={t.signOut} onPress={async()=>{try{await removePushDevice(access.profile.id);}catch{/* Session revocation remains the delivery safety boundary when offline. */}const result = await authClient?.auth.signOut({ scope:'local' });if (result?.error) setError(true);else { await refresh();router.replace('/login'); }}} secondary />{error && <Notice>{t.authNetwork}</Notice>}</Page>;
}
