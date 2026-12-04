import {useState} from 'react';
import {Platform} from 'react-native';
import {useRouter} from 'expo-router';
import {useNotificationInbox} from '@rantelio/api-client/customer-react';
import {invalidateAccount} from '@rantelio/api-client';
import {notificationCopy,localDate} from '@rantelio/i18n';
import {useAuth} from '../lib/auth-context';
import {usePreview} from '../lib/preview-context';
import {notificationTransport} from '../lib/notification-client';
import {enableExplainedPush,pushConfigured,openNotificationDestination} from '../lib/native-push';
import {Page,Panel,Label,Action,Notice,Row} from '../components/ui';
export function NotificationBadge(){const {access,loading}=useAuth();const {locale}=usePreview();const c=notificationCopy[locale];const actor=loading?null:access?.profile.id??null;const s=useNotificationInbox(notificationTransport,actor);return actor?<Action secondary title={`${c.title}${s.data?` (${s.data.unread>99?'99+':s.data.unread})`:''}`} href="/notifications"/>:null;}
export function NotificationsScreen(){const {access,loading,networkError}=useAuth();return <Inbox key={access?.profile.id??'guest'} actor={loading?null:access?.profile.id??null} loadingAuth={loading} offline={networkError}/>;}
function Inbox({actor,loadingAuth,offline}:{actor:string|null;loadingAuth:boolean;offline:boolean}){
 const {locale}=usePreview();const c=notificationCopy[locale];const router=useRouter();const [offset,setOffset]=useState(0);const [error,setError]=useState(false);const [busy,setBusy]=useState(false);const [permission,setPermission]=useState<'denied'|'registered'|'disabled'|null>(null);const s=useNotificationInbox(notificationTransport,actor,offset);
 async function change(id?:string,read?:boolean){if(!actor||busy)return;setBusy(true);setError(false);try{await notificationTransport(id?{operation:'read',expectedActorId:actor,id,read:read!}:{operation:'readAll',expectedActorId:actor});invalidateAccount();}catch{setError(true);}finally{setBusy(false);}}
 async function open(id:string){if(!actor||busy)return;setBusy(true);setError(false);try{const destination=await notificationTransport({operation:'resolve',expectedActorId:actor,id});await openNotificationDestination(destination,path=>router.push(path));}catch{setError(true);}finally{setBusy(false);}}
 return <Page title={c.title} synthetic={false}><Label kind="headline" accessibilityRole="header">{c.title}</Label>{loadingAuth||s.loading?<Label accessibilityLiveRegion="polite">{c.loading}</Label>:!actor?<Action title={c.login} href="/login?next=%2Fnotifications"/>:null}
 {(s.error||error||offline)&&<><Notice>{offline||Platform.OS==='web'&&typeof navigator!=='undefined'&&!navigator.onLine?c.offline:c.error}</Notice><Action title={c.retry} onPress={()=>{setError(false);s.retry();}} secondary/></>}
 {s.data&&<><Label accessibilityLiveRegion="polite">{c.unread}: {s.data.unread}</Label><Action title={c.all} disabled={busy||s.data.unread===0} onPress={()=>void change()} secondary/>{s.data.items.length===0?<Notice>{c.empty}</Notice>:s.data.items.map(n=><Panel key={n.id}><Label kind="title">{c[n.kind==='created'&&n.businessId?'businessCreated':n.kind]}</Label>{!n.read&&<Label>{c.unread}</Label>}<Label>{localDate(n.createdAt,locale,true)}</Label><Action title={c.open} disabled={busy} onPress={()=>void open(n.id)}/><Action title={n.read?c.unreadAction:c.read} disabled={busy} onPress={()=>void change(n.id,!n.read)} secondary/></Panel>)}<Row>{offset>0&&<Action title={c.previous} disabled={busy} onPress={()=>setOffset(Math.max(0,offset-20))} secondary/>}{s.data.nextOffset!==null&&<Action title={c.next} disabled={busy} onPress={()=>setOffset(s.data!.nextOffset!)} secondary/>}</Row><Action title={c.retry} onPress={s.retry} secondary/></>}
 {actor&&<Panel><Label>{c.permissionPurpose}</Label>{!pushConfigured&&<Notice>{c.disabled}</Notice>}{pushConfigured&&<Action title={busy?c.working:c.permissionAction} disabled={busy} onPress={async()=>{setBusy(true);setError(false);try{setPermission(await enableExplainedPush(actor));}catch{setError(true);}finally{setBusy(false);}}}/>}{permission&&<Notice>{c[permission]}</Notice>}</Panel>}
 </Page>;
}
