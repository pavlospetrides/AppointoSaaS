import {useEffect,useState} from 'react';
import type {NotificationPage} from '@rantelio/contracts';
import type {NotificationTransport} from './notifications.ts';
import {subscribeAccount} from './account-events.ts';
export function useNotificationInbox(load:NotificationTransport,actor:string|null,offset=0,businessId?:string){
 const key=JSON.stringify([actor,offset,businessId]);const [attempt,setAttempt]=useState(0);
 const [state,setState]=useState<{key:string;attempt:number;data:NotificationPage|null;error:boolean}>({key:'',attempt:-1,data:null,error:false});
 useEffect(()=>subscribeAccount(()=>setAttempt(n=>n+1)),[]);
 useEffect(()=>{if(!actor)return;const timer=setInterval(()=>setAttempt(n=>n+1),60000);return()=>clearInterval(timer);},[actor]);
 useEffect(()=>{if(!actor)return;const abort=new AbortController();void load({operation:'inbox',expectedActorId:actor,offset,...(businessId?{businessId}:{})},abort.signal).then(data=>{if(!abort.signal.aborted)setState({key,attempt,data,error:false});},()=>{if(!abort.signal.aborted)setState({key,attempt,data:null,error:true});});return()=>abort.abort();},[key,attempt,load,actor,offset,businessId]);
 const current=state.key===key&&state.attempt===attempt&&actor!==null;
 return {data:current?state.data:null,error:current&&state.error,loading:actor!==null&&!current,retry:()=>setAttempt(n=>n+1)};
}
