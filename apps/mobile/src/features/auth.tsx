import {AccountSettings} from './customer-account';
import { useEffect,useRef,useState,useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import { Redirect,useRouter,useLocalSearchParams } from 'expo-router';
import { authFailure,parseAuthCallback,authNextPath } from '@rantelio/api-client';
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
      if (mode === 'login') { if(access)await removePushDevice(access.profile.id);const { error } = await authClient.auth.signInWithPassword({ email:email.trim(),password });if (error) throw error;await refresh();if (onAuthenticated) onAuthenticated();else {const destination=authNextPath(next??await bookingStorage.getItem('rantelio.booking.return'));await bookingStorage.removeItem('rantelio.booking.return');router.replace(destination);} }
      if (mode === 'register') { const { error } = await authClient.auth.signUp({ email:email.trim(),password,options:{ emailRedirectTo:callback,data:{ display_name:name,locale } } });if (error) throw error;setMessage('authCheckVerification'); }
      if (mode === 'recovery') { const { error } = await authClient.auth.resetPasswordForEmail(email.trim(),{ redirectTo:callback });if (error) throw error;setMessage('authRecoveryRequested'); }
      if (mode === 'updatePassword') { if (!recovery) { setMessage('authForbidden');return; }const { error } = await authClient.auth.updateUser({ password });if (error) throw error;setRecovery(false);await authClient.auth.signOut({ scope:'local' });router.replace('/login'); }
    } catch (error) { setMessage(authFailure(error as { code?:string;status?:number })); } finally { setBusy(false); }
  }
  const title = mode === 'login' ? t.loginTitle:mode === 'register' ? t.registerTitle:mode === 'recovery' ? t.forgot:t.authUpdatePassword;
  return <Page title={title} synthetic={false}><Label kind="headline" accessibilityRole="header">{title}</Label><Notice>{authClient ? t.authIntro:t.authConfigMissing}</Notice>{mode === 'register' && <><Field editable={hydrated&&!busy} label={t.name} value={name} onChangeText={setName} maxLength={100} autoComplete="name" /><Row><Chip title={t.authCustomerSignup} selected={!owner} onPress={()=>setOwner(false)} /><Chip title={t.authOwnerSignup} selected={owner} onPress={()=>setOwner(true)} /></Row>{owner && <Notice>{t.authDraftExplanation}</Notice>}</>}{mode !== 'updatePassword' && <Field editable={hydrated&&!busy} label={t.email} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" maxLength={254} />}{mode !== 'recovery' && <Field editable={hydrated&&!busy} label={mode === 'updatePassword' ? t.authNewPassword:t.password} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete={mode === 'login' ? 'current-password':'new-password'} maxLength={128} />}<Action title={busy ? t.authWorking:!authClient ? t.authDisabled:mode === 'login' ? t.login:mode === 'register' ? t.register:mode === 'recovery' ? t.forgot:t.authUpdatePassword} onPress={()=>void submit()} disabled={!hydrated || !authClient || busy || (mode !== 'recovery' && password.length < 8) || (mode !== 'updatePassword' && !email.includes('@')) || (mode === 'updatePassword' && !recovery)} />{message && <Label accessibilityLiveRegion="polite">{t[message]}</Label>}{owner && message === 'authCheckVerification' && <Action title={t.authOnboarding} href="/onboarding" secondary />}{mode !== 'updatePassword' && <><Action title={mode === 'login' ? t.register:t.login} href={mode === 'login' ? '/register':'/login'} secondary /><Action title={t.forgot} href="/recovery" secondary /></>}</Page>;
}
export function AuthCallback() {
  const url = Linking.useURL();const started = useRef(false);const { t } = usePreview();const { refresh,setRecovery } = useAuth();const router = useRouter();const [failed,setFailed] = useState(false);
  useEffect(()=>{
    if (!url || started.current) return;started.current = true;
    const parsed = parseAuthCallback(url,[Linking.createURL('auth/callback'),'rantelio-dev://auth/callback']);
    if (Platform.OS === 'web') history.replaceState(null,'','/auth/callback');
    if (!parsed || !authClient) { queueMicrotask(()=>setFailed(true));return; }
    void (async()=>{
      const result = parsed.code ? await authClient.auth.exchangeCodeForSession(parsed.code):await authClient.auth.verifyOtp({ token_hash:parsed.tokenHash!,type:parsed.type });
      if (result.error) { setFailed(true);return; }
      const recovered = parsed.code ? 'redirectType' in result.data && result.data.redirectType === 'recovery':parsed.type === 'recovery';
      setRecovery(recovered);await refresh();const destination=authNextPath(await bookingStorage.getItem('rantelio.booking.return'));await bookingStorage.removeItem('rantelio.booking.return');router.replace(recovered ? '/auth/update-password':destination);
    })().catch(()=>setFailed(true));
  },[url,refresh,router,setRecovery]);
  return <Page title={t.authVerify}><Label accessibilityLiveRegion="polite">{failed ? t.authInvalid:t.authWorking}</Label></Page>;
}
export function AccountScreen() {
  const { access,loading,networkError,refresh } = useAuth();const { t } = usePreview();const [error,setError] = useState(false);const router = useRouter();
  if (loading) return <Page title={t.authAccount} synthetic={false}><Label>{t.authRestoring}</Label></Page>;
  if (networkError) return <Page title={t.authAccount} synthetic={false}><Notice>{t.authNetwork}</Notice><Action title={t.retry} onPress={()=>void refresh()} /></Page>;
  if (!access) return <Redirect href="/login" />;
  return <Page title={t.authAccount} synthetic={false}><Label kind="headline">{access.profile.displayName}</Label><Label>{t.authSignedIn}</Label><AccountSettings/><Panel><Label kind="title">{t.authMemberships}</Label>{access.memberships.map(member=><Label key={member.businessId}>{member.businessName} · {member.role === 'owner' ? t.authOwner:member.role === 'manager' ? t.authManager:t.authStaff}</Label>)}{!access.memberships.length && <Label>{t.authNoBusinesses}</Label>}</Panel><Action title={t.authOnboarding} href="/onboarding" /><Action title={t.signOut} onPress={async()=>{try{await removePushDevice(access.profile.id);}catch{/* Session revocation remains the delivery safety boundary when offline. */}const result = await authClient?.auth.signOut({ scope:'local' });if (result?.error) setError(true);else { await refresh();router.replace('/login'); }}} secondary />{error && <Notice>{t.authNetwork}</Notice>}</Page>;
}
export function OnboardingScreen() {
  const { access,loading,refresh } = useAuth();const { t } = usePreview();const [name,setName] = useState('');const [category,setCategory] = useState('20000000-0000-4000-8000-000000000001');const [busy,setBusy] = useState(false);const [message,setMessage] = useState<MessageKey | null>(null);
  if (loading) return <Page title={t.authOnboarding}><Label>{t.authRestoring}</Label></Page>;
  if (!access) return <Redirect href="/login" />;
  return <Page title={t.authOnboarding}><Label kind="title">{t.authOnboarding}</Label><Notice>{t.authDraftExplanation}</Notice><Field label={t.authBusinessName} value={name} onChangeText={setName} maxLength={120} /><Row><Chip title={t.hair} selected={category.endsWith('1')} onPress={()=>setCategory('20000000-0000-4000-8000-000000000001')} /><Chip title={t.fitness} selected={category.endsWith('2')} onPress={()=>setCategory('20000000-0000-4000-8000-000000000002')} /></Row><Action title={t.authCreateDraft} disabled={busy || name.trim().length < 3} onPress={async()=>{setBusy(true);try {const result = await authClient!.rpc('begin_business_onboarding',{ business_name:name,category });if (result.error) setMessage(authFailure(result.error));else {await refresh();setMessage('authSignedIn');}} catch {setMessage('authNetwork');} finally {setBusy(false);}}} />{message && <Notice>{t[message]}</Notice>}<Action title={t.authAccount} href="/account" secondary /></Page>;
}
