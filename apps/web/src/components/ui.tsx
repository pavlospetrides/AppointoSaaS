'use client';
import Link from 'next/link';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { iconPaths } from '@rantelio/design-tokens';
import type { IconName } from '@rantelio/design-tokens';
import { money } from '@rantelio/i18n';
import type { Provider } from '@rantelio/preview';
import { usePreview } from './preview-context';
import { useAuth } from '../auth/client';
import {NotificationLink} from '../notifications/inbox';

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={iconPaths[name]} /></svg>;
}
export function Wordmark() { return <span className="wordmark"><span className="brand-mark"><Icon name="mark" size={25} /></span><span>rantelio</span></span>; }
export function Header({synthetic=false}:{synthetic?:boolean}={}) {
  const { t, locale, setLocale, theme, setTheme } = usePreview();
  const { access } = useAuth();
  // Customer navigation shares the same authenticated session as booking.
  return <><a className="skip-link" href="#main">{t.skip}</a><header className="site-header"><Link href="/" aria-label="Rantelio"><Wordmark /></Link><nav aria-label={t.menu} className="public-nav"><Link href="/explore">{t.explore}</Link><Link href="/appointments">{t.bookingAppointments}</Link><Link href="/dashboard/demo">{t.business}</Link><Link href={synthetic?"/favorites?preview=synthetic":"/favorites"} aria-label={t.favorites}><Icon name="heart" size={21} /></Link></nav><div className="header-tools"><NotificationLink/><button className="plain language" onClick={() => setLocale(locale === 'en' ? 'el' : 'en')} aria-label={t.language}>{locale === 'en' ? 'ΕΛ' : 'EN'}</button><button className="icon-button" aria-label={theme === 'light' ? t.dark : t.light} onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}><Icon name={theme === 'light' ? 'moon' : 'sun'} /></button><Link className="button compact header-login" href={access ? "/account":"/login"} aria-label={access ? t.authAccount:t.login}><span className="login-copy">{access ? t.authAccount:t.login}</span><span className="login-symbol"><Icon name="user" /></span></Link></div></header></>;
}
export function DemoNotice({ workspace = false }: { workspace?: boolean }) {
  const { t } = usePreview();
  return <aside className="demo-notice"><strong>{t.demo}</strong><span>{workspace ? t.workspaceNotice : t.demoNotice}</span></aside>;
}
export function PreviewControls() {
  const { t, state, setState } = usePreview();
  return <label className="preview-controls">{t.previewState}<select value={state} onChange={event => setState(event.target.value as typeof state)}>{(['content','loading','empty','error'] as const).map(value => <option value={value} key={value}>{t[value]}</option>)}</select></label>;
}
export function DataState({ children }: { children: ReactNode }) {
  const { t, state, setState } = usePreview();
  if (state === 'content') return children;
  return <section className="state-panel" role={state === 'error' ? 'alert' : 'status'} aria-busy={state === 'loading'}><Icon name={state === 'error' ? 'spark' : 'calendar'} size={36} /><h2>{state === 'error' ? t.errorTitle : state === 'empty' ? t.emptyTitle : t.loading}</h2><p>{state === 'error' ? t.errorBody : state === 'empty' ? t.emptyBody : t.loadingBody}</p><button className="button" onClick={() => setState('content')}>{state === 'error' ? t.retry : t.restore}</button></section>;
}
export function ProviderCard({ provider, compact = false, startingPriceCents }: { provider: Provider; compact?: boolean; startingPriceCents?: number }) {
  const { t, locale, favorites, toggleFavorite } = usePreview();
  const saved = favorites.includes(provider.id);
  return <article className={`provider-card ${compact ? 'horizontal' : ''}`} data-ui><Link className="provider-image" href={`/book/${provider.id}?preview=synthetic`} tabIndex={-1} aria-hidden="true"><Image loading="eager" src={`/images/${provider.image}.jpg`} alt="" width={650} height={480} sizes="(max-width: 700px) 90vw, 40vw" /></Link><div className="provider-card-body"><div className="row between"><span className="muted">{t[provider.category]}</span><button className={`icon-button ${saved ? 'is-saved' : ''}`} aria-pressed={saved} aria-label={`${saved ? t.unsave : t.save}: ${provider.name}`} onClick={() => toggleFavorite(provider.id)}><Icon name="heart" /></button></div><h3><Link href={`/book/${provider.id}?preview=synthetic`}>{provider.name}</Link></h3><p className="muted">{provider.area[locale]}</p><div className="row between"><span>{t.from} <strong>{money(startingPriceCents ?? Math.min(...provider.services.map(service => service.priceCents)), locale)}</strong></span><span className="small muted">{t.synthetic}</span></div></div></article>;
}
export function Footer() { const { t } = usePreview(); return <footer className="site-footer"><Wordmark /><p>{t.footer}</p><div className="row wrap"><Link href="/privacy">{t.privacy}</Link><Link href="/support">{t.support}</Link><Link href="/dashboard/demo">{t.business}</Link><Link href="/preview/admin">{t.admin}</Link></div><small><a href="https://unsplash.com/license">{t.photosCredit}</a></small></footer>; }
