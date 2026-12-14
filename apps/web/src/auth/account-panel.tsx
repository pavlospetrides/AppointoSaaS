'use client';
import {AccountSettings} from '../account/customer-account';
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
  const { t,locale } = usePreview();const { refresh } = useAuth();const router = useRouter();const [error,setError] = useState(false);
  return <><Header /><main id="main" className="page-container"><h1>{t.authAccount}</h1><p>{access.profile.displayName}</p><p>{t.authSignedIn}</p><AccountSettings/><h2>{t.authMemberships}</h2>{!access.memberships.length && <p>{t.authNoBusinesses}</p>}{access.memberships.map(member=><p key={member.businessId}><Link className="text-link" href={`/dashboard/${member.businessId}`}>{member.businessName} · {t[roleKey(member.role)]}</Link></p>)}<p><Link className="text-link" href="/onboarding">{locale==='el'?'Ρύθμιση της επιχείρησής μου':'Set up my business'}</Link></p>{access.memberships.length>0&&<p><Link className="text-link" href="/business-hub">{t.workspace}</Link></p>}{access.platformAdmin && <p><Link href="/admin">{t.admin}</Link></p>}<button className="button" onClick={async()=>{ try { await authAction('logout');await refresh();router.replace('/login');router.refresh(); } catch { setError(true); } }}>{t.signOut}</button>{error && <p role="alert">{t.authNetwork}</p>}</main><Footer /></>;
}
