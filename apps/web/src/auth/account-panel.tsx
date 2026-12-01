'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { AuthAccess } from '@rantelio/contracts';
import type { MessageKey } from '@rantelio/i18n';
import { usePreview } from '../components/preview-context';
import { Header,Footer } from '../components/ui';
import { authAction,useAuth } from './client';
export const roleKey = (role:string):MessageKey => role === 'owner' ? 'authOwner':role === 'manager' ? 'authManager':'authStaff';
export function AccountPanel({ access }:{ access:AuthAccess }) {
  const { t } = usePreview();const { refresh } = useAuth();const router = useRouter();const [error,setError] = useState(false);
  return <><Header /><main id="main" className="page-shell"><h1>{t.authAccount}</h1><p>{access.profile.displayName}</p><p>{t.authSignedIn}</p><h2>{t.authMemberships}</h2>{!access.memberships.length && <p>{t.authNoBusinesses}</p>}{access.memberships.map(member=><p key={member.businessId}><Link className="text-link" href={`/dashboard/${member.businessId}`}>{member.businessName} · {t[roleKey(member.role)]}</Link></p>)}<p><Link className="text-link" href="/onboarding">{t.authOnboarding}</Link></p>{access.platformAdmin && <p><Link href="/admin">{t.admin}</Link></p>}<button className="button" onClick={async()=>{ try { await authAction('logout');await refresh();router.replace('/login');router.refresh(); } catch { setError(true); } }}>{t.signOut}</button>{error && <p role="alert">{t.authNetwork}</p>}</main><Footer /></>;
}
export function Onboarding() {
  const { t } = usePreview();const router = useRouter();const { refresh } = useAuth();const [message,setMessage] = useState<MessageKey | null>(null);const [busy,setBusy] = useState(false);
  return <><Header /><main id="main" className="page-shell"><h1>{t.authOnboarding}</h1><p>{t.authDraftExplanation}</p><form className="settings-form" onSubmit={async event=>{ event.preventDefault();setBusy(true);const fields = Object.fromEntries(new FormData(event.currentTarget));try { const result = await authAction('onboard',fields);await refresh();if (typeof result.data === 'string') router.push(`/dashboard/${result.data}`); } catch { setMessage('authForbidden'); } finally { setBusy(false); } }}><label>{t.authBusinessName}<input name="name" required minLength={3} maxLength={120} placeholder="Fictional …" /></label><label>{t.categories}<select name="category"><option value="20000000-0000-4000-8000-000000000001">{t.hair}</option><option value="20000000-0000-4000-8000-000000000002">{t.fitness}</option></select></label><button className="button" disabled={busy}>{t.authCreateDraft}</button>{message && <p role="status">{t[message]}</p>}</form></main><Footer /></>;
}
