'use client';
import { useEffect,useRef,useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { AuthAccess } from '@rantelio/contracts';
import { usePreview } from '../components/preview-context';
import { Header } from '../components/ui';
import { roleKey } from './account-panel';
import { AuthForm } from '../features/account';
import { authAction,useAuth } from './client';

export function TenantControls({ businessId,access }:{ businessId:string; access:AuthAccess }) {
  const { t } = usePreview();const router = useRouter();const role = access.memberships.find(m=>m.businessId === businessId)?.role;
  const [link,setLink] = useState('');const [busy,setBusy] = useState(false);const [failed,setFailed] = useState(false);const [revoked,setRevoked] = useState(false);
  return <section className="workspace-panel settings-form"><Link className="text-link" href="/account">{t.authAccount}</Link><label>{t.authMemberships}<select aria-label={t.authMemberships} value={businessId} onChange={event=>router.push(`/dashboard/${event.target.value}`)}>{access.memberships.map(member=><option key={member.businessId} value={member.businessId}>{member.businessName} · {t[roleKey(member.role)]}</option>)}</select></label>{(role === 'owner' || role === 'manager') && <>
    <form onSubmit={async event=>{ event.preventDefault();setBusy(true);setFailed(false);setLink('');const fields = Object.fromEntries(new FormData(event.currentTarget));try { const result = await authAction('invite',{ ...fields,businessId });const data = result.data as { token?:string };if (data.token) setLink(`${location.origin}/invitations/accept#token=${data.token}`); } catch { setFailed(true); } finally { setBusy(false); } }}><label>{t.email}<input type="email" name="email" required maxLength={254} /></label><label>{t.authInviteRole}<select name="role"><option value="staff">{t.authStaff}</option>{role === 'owner' && <option value="manager">{t.authManager}</option>}</select></label><button className="button" disabled={busy}>{t.authInviteCreate}</button></form>
    {link && <label>{t.authInviteCreated}<input readOnly value={link} onFocus={event=>event.target.select()} autoComplete="off" /></label>}
    <form onSubmit={async event=>{event.preventDefault();setBusy(true);setFailed(false);const memberId = new FormData(event.currentTarget).get('memberId');try { await authAction('revoke',{ businessId,memberId });setRevoked(true); } catch { setFailed(true); } finally { setBusy(false); }}}><label>{t.authRevoke}<input name="memberId" required pattern="[a-f0-9-]{36}" placeholder="UUID" /></label><button className="button secondary" disabled={busy}>{t.authRevoke}</button></form>{revoked && <p role="status">{t.authRevokeDone}</p>}</>}{failed && <p role="alert">{t.authForbidden}</p>}</section>;
}
export function AcceptInvitation() {
  const { t } = usePreview();const { access,loading,refresh } = useAuth();const captured = useRef(false);const [token,setToken] = useState('');const [ready,setReady] = useState(false);const [done,setDone] = useState(false);const [failed,setFailed] = useState(false);const [busy,setBusy] = useState(false);
  useEffect(()=>{ if (captured.current) return;captured.current=true;const raw = new URLSearchParams(location.hash.slice(1)).get('token') ?? '';history.replaceState(null,'','/invitations/accept');queueMicrotask(()=>{setToken(/^[a-f0-9]{64}$/.test(raw) ? raw:'');setReady(true);}); },[]);
  return <><Header /><main id="main" className="page-shell"><h1>{t.authInviteAccept}</h1>{loading || !ready ? <p role="status">{t.authRestoring}</p>:!token && !done ? <p role="alert">{t.authInviteInvalid}</p>:!access ? <><p>{t.authInviteLogin}</p><AuthForm mode="login" onAuthenticated={()=>void refresh()} /></>:done ? <><p role="status">{t.authInviteAccepted}</p><Link href="/account">{t.authAccount}</Link></>:<button className="button" disabled={busy} onClick={async()=>{setBusy(true);try { await authAction('redeem',{ token });setToken('');setDone(true);await refresh(); } catch { setFailed(true); } finally { setBusy(false); }}}>{t.authInviteAccept}</button>}{failed && <p role="alert">{t.authInviteInvalid}</p>}</main></>;
}
