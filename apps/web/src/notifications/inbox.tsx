'use client';
import {useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useNotificationInbox} from '@rantelio/api-client/customer-react';
import {invalidateAccount,notificationPath} from '@rantelio/api-client';
import {notificationCopy,localDate} from '@rantelio/i18n';
import {useAuth} from '../auth/client';
import {usePreview} from '../components/preview-context';
import {notificationTransport} from './transport';
import {iconPaths} from '@rantelio/design-tokens';
export function NotificationLink(){const {access,loading}=useAuth();const {locale}=usePreview();const c=notificationCopy[locale];const s=useNotificationInbox(notificationTransport,loading?null:access?.profile.id??null);return access&&!loading?<Link className="icon-button notification-navigation" href="/notifications" aria-label={`${c.title}${s.data?`: ${c.unread} ${s.data.unread}`:''}`}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true"><path d={iconPaths.bell}/></svg>{s.data&&s.data.unread>0&&<span className="notification-badge">{s.data.unread>99?'99+':s.data.unread}</span>}</Link>:null;}
export function NotificationInbox({businessId}:{businessId?:string}){const {access,loading}=useAuth();const actor=loading?null:access?.profile.id??null;return <Inbox key={`${actor}:${businessId}`} actor={actor} loadingAuth={loading} businessId={businessId}/>;}
function Inbox({actor,loadingAuth,businessId}:{actor:string|null;loadingAuth:boolean;businessId?:string}){
 const {locale}=usePreview();const c=notificationCopy[locale];const router=useRouter();const [offset,setOffset]=useState(0);const [error,setError]=useState(false);const [busy,setBusy]=useState(false);const s=useNotificationInbox(notificationTransport,actor,offset,businessId);
 async function change(id?:string,read?:boolean){if(!actor||busy)return;setBusy(true);setError(false);try{await notificationTransport(id?{operation:'read',expectedActorId:actor,id,read:read!}:{operation:'readAll',expectedActorId:actor,...(businessId?{businessId}:{})});invalidateAccount();}catch{setError(true);}finally{setBusy(false);}}
 async function open(id:string){if(!actor||busy)return;setBusy(true);setError(false);try{const destination=await notificationTransport({operation:'resolve',expectedActorId:actor,id});router.push(notificationPath(destination));}catch{setError(true);}finally{setBusy(false);}}
 return <section aria-label={c.title}><h2>{c.title}</h2>{loadingAuth||s.loading?<p role="status">{c.loading}</p>:!actor?<Link href="/login?next=%2Fnotifications">{c.login}</Link>:null}
 {(s.error||error)&&<div role="alert"><p>{typeof navigator!=='undefined'&&!navigator.onLine?c.offline:c.error}</p><button className="button secondary" onClick={()=>{setError(false);s.retry();}}>{c.retry}</button></div>}
 {s.data&&<><p aria-live="polite">{c.unread}: {s.data.unread}</p><button className="button secondary" disabled={busy||s.data.unread===0} onClick={()=>void change()}>{c.all}</button>{s.data.items.length===0?<p>{c.empty}</p>:<ul className="notification-list">{s.data.items.map(n=><li key={n.id}><article className="panel"><p><strong>{c[n.kind==='created'&&n.businessId?'businessCreated':n.kind]}</strong>{!n.read&&` · ${c.unread}`}</p><p><time dateTime={n.createdAt}>{localDate(n.createdAt,locale,true)}</time></p><div className="row wrap"><button className="button secondary" disabled={busy} onClick={()=>void open(n.id)}>{c.open}</button><button className="button secondary" disabled={busy} onClick={()=>void change(n.id,!n.read)}>{n.read?c.unreadAction:c.read}</button></div></article></li>)}</ul>}<div className="row wrap">{offset>0&&<button className="button secondary" disabled={busy} onClick={()=>setOffset(Math.max(0,offset-20))}>{c.previous}</button>}{s.data.nextOffset!==null&&<button className="button secondary" disabled={busy} onClick={()=>setOffset(s.data!.nextOffset!)}>{c.next}</button>}<button className="button secondary" disabled={busy} onClick={s.retry}>{c.retry}</button></div></>}
 </section>;
}
