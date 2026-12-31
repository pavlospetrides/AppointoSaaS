'use client';
import {usePathname} from 'next/navigation';
import {NotificationProvider,type NotificationItem} from '@rantelio/api-client/feedback-react';
import {notificationCopy} from '@rantelio/api-client/feedback';
import {useAuth} from '../auth/client';
import {usePreview} from './preview-context';
import type {ReactNode} from 'react';
export function AppNotifications({children}:{children:ReactNode}){
 const {access}=useAuth(),{locale}=usePreview(),route=usePathname();
 return <NotificationProvider actor={access?.profile.id} route={route} render={(item,dismiss)=>
   <SuccessToast item={item} dismiss={dismiss} locale={locale}/>}>{children}</NotificationProvider>;
}
export function SuccessToast({item,dismiss,locale}:{item:NotificationItem|null;dismiss:()=>void;locale:'en'|'el'}){
 const c=notificationCopy[locale];
 return <div className="notification-host" aria-live="polite" aria-atomic="true">{item&&<div key={item.id} role="status" className={`notification-toast ${item.kind}`}>
   <span aria-hidden="true">{item.kind==='success'?'✓':'!'}</span>
   <span>{c[item.code]}</span>{item.onRetry&&<button type="button" className="notification-control" onClick={()=>{dismiss();item.onRetry?.();}}>{c.retry}</button>}<button type="button" className="notification-control" aria-label={c.dismiss} onClick={dismiss}>×</button>
   </div>}</div>;
}
