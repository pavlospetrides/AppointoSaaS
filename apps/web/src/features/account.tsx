'use client';
import {PrivacyPanel} from '../privacy/panel';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { authNextPath } from '@rantelio/api-client';
import type { MessageKey } from '@rantelio/i18n';
import { usePreview } from '../components/preview-context';
import { DemoNotice,Footer,Header,Icon } from '../components/ui';
import { authAction,authConfigured,useAuth } from '../auth/client';
export type AuthMode = 'login' | 'register' | 'recovery' | 'updatePassword';
export function AuthForm({ mode,onAuthenticated }:{ mode:AuthMode; onAuthenticated?:()=>void }) {
  const { t,locale } = usePreview();const { refresh } = useAuth();const router = useRouter();
  const [message,setMessage] = useState<MessageKey | null>(null);const [busy,setBusy] = useState(false);const [owner,setOwner] = useState(false);
  async function submit(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();setBusy(true);setMessage(null);const fields = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const current=new URLSearchParams(location.search).get('next')??(location.pathname.startsWith('/book/')?`${location.pathname}${location.search}`:null);
      if(current)sessionStorage.setItem('rantelio.booking.return',authNextPath(current));
      const result = await authAction(mode,{ ...fields,locale });setMessage(result.message ?? null);await refresh();
      if (mode === 'login') {
        const resolved=await authAction('destination',{expectedActorId:result.actorId,next:current??sessionStorage.getItem('rantelio.booking.return')});
        if(!resolved.destination)throw Error('authNetwork');
        if(onAuthenticated)onAuthenticated();else {router.replace(authNextPath(resolved.destination));router.refresh();}
        sessionStorage.removeItem('rantelio.booking.return');
      }
      if (mode === 'updatePassword') router.replace('/login');
    } catch (error) { setMessage(error instanceof Error && error.message in t ? error.message as MessageKey:'authNetwork'); } finally { setBusy(false); }
  }
  return <><p>{t.authIntro}</p>{!authConfigured && <p role="status">{t.authConfigMissing}</p>}<form onSubmit={submit}>
    {mode === 'register' && <><label>{t.name}<input name="name" autoComplete="name" required maxLength={100} /></label><label>{t.authAccountType}<select name="accountType" value={owner ? 'professional':'customer'} onChange={event=>setOwner(event.target.value === 'professional')}><option value="customer">{t.authCustomerSignup}</option><option value="professional">{t.authOwnerSignup}</option></select></label>{owner && <p>{t.authDraftExplanation}</p>}</>}
    {mode !== 'updatePassword' && <label>{t.email}<input type="email" name="email" autoComplete="email" required maxLength={254} /></label>}
    {mode !== 'recovery' && <label>{mode === 'updatePassword' ? t.authNewPassword:t.password}<input type="password" name="password" autoComplete={mode === 'login' ? 'current-password':'new-password'} required minLength={8} maxLength={128} /></label>}
    <button className="button full" disabled={!authConfigured || busy}>{busy ? t.authWorking:!authConfigured ? t.authDisabled:mode === 'login' ? t.login:mode === 'register' ? t.register:mode === 'recovery' ? t.forgot:t.authUpdatePassword}</button>
    {message && <p role="status">{t[message]}</p>}{mode === 'register' && message === 'authCheckVerification' && owner && <Link className="text-link" href="/onboarding">{t.authOnboarding}</Link>}
    {mode !== 'updatePassword' && <p><Link className="text-link" href={mode === 'login' ? '/register':'/login'}>{mode === 'login' ? t.register:t.login}</Link></p>}{mode === 'login' && <Link className="text-link" href="/recovery">{t.forgot}</Link>}
  </form></>;
}
export function Account({ mode }:{ mode:AuthMode | 'privacy' }) {
  const { t } = usePreview();const {access}=useAuth();
  return <><Header /><DemoNotice /><main id="main" className="account-page"><div className="account-art"><Icon name="mark" size={160} /><p>{t.footer}</p></div><section className="account-form"><h1>{mode === 'login' ? t.loginTitle:mode === 'register' ? t.registerTitle:mode === 'recovery' ? t.forgot:mode === 'updatePassword' ? t.authUpdatePassword:t.privacy}</h1>{mode === 'privacy' ? <><p>{t.privacyBody}</p>{access?<PrivacyPanel key={access.profile.id} actor={access.profile.id}/>:<Link href="/login?next=%2Fprivacy">{t.login}</Link>}</>:<AuthForm mode={mode} />}<Link className="text-link" href="/explore">{t.exploreAction}</Link></section></main><Footer /></>;
}
