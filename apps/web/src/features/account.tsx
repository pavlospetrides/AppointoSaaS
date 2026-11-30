'use client';
import Link from 'next/link';
import { usePreview } from '../components/preview-context';
import { DemoNotice, Footer, Header, Icon } from '../components/ui';

export function Account({ mode }: { mode: 'login' | 'register' | 'privacy' | 'recovery' }) {
  const { t } = usePreview();
  const auth = mode === 'login' || mode === 'register';
  return <><Header /><DemoNotice /><main id="main" className="account-page"><div className="account-art"><Icon name="mark" size={160} /><p>{t.footer}</p></div><section className="account-form"><h1>{mode === 'login' ? t.loginTitle : mode === 'register' ? t.registerTitle : mode === 'recovery' ? t.forgot : t.privacy}</h1><p>{auth ? t.authBody : mode === 'recovery' ? t.recoveryBody : t.privacyBody}</p>{auth && <form onSubmit={event => event.preventDefault()} autoComplete="off">{mode === 'register' && <label>{t.name}<input name="demo-name" autoComplete="off" placeholder={t.name} /></label>}<label>{t.email}<input type="email" name="demo-email" autoComplete="off" placeholder="demo@example.invalid" /></label><label>{t.password}<input type="password" name="demo-password" autoComplete="new-password" placeholder="••••••••" /></label><button className="button full" disabled>{t.authDisabled}</button><p><Link className="text-link" href={mode === 'login' ? '/register' : '/login'}>{mode === 'login' ? t.register : t.login}</Link></p>{mode === 'login' && <Link className="text-link" href="/recovery">{t.forgot}</Link>}</form>}<Link className="text-link" href="/explore">{t.exploreAction}</Link></section></main><Footer /></>;
}
