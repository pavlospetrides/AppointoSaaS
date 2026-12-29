'use client';
import {useEffect,useRef,useState,useSyncExternalStore,type ReactNode} from 'react';
import {createNotificationStore,subscribeNotifications,type NotificationItem} from './feedback';
export type {NotificationItem} from './feedback';
/** Shared lifetime, scoping and dismissal for web and native; rendering uses each platform's primitives. */
export function NotificationProvider({actor,route,children,render}:{actor?:string;route:string;children:ReactNode;render:(item:NotificationItem|null,dismiss:()=>void)=>ReactNode}){
 const [store]=useState(createNotificationStore),scope=useRef(actor),path=useRef(route);
 const item=useSyncExternalStore(store.subscribe,store.getSnapshot,()=>null);
 useEffect(()=>{if(scope.current!==actor){scope.current=actor;store.reset();}return subscribeNotifications(event=>{if(event.actor===undefined||event.actor===(actor??'anonymous'))store.push(event);});},[actor,store]);
 useEffect(()=>{if(path.current!==route){path.current=route;store.dismissError();}},[route,store]);
 useEffect(()=>()=>store.dispose(),[store]);
 return <>{children}{render(item,store.dismiss)}</>;
}
