import {useEffect,useState} from 'react';
import {subscribeAccount} from './account-events.ts';
import type {AccountCommand} from '@rantelio/contracts';
import type {AccountResult,AccountTransport} from './customer-account.ts';
/** A changed actor/query immediately conceals stale private data, before effects run. */
export function useAccountResource<Q extends AccountCommand>(load:AccountTransport,query:Q|null){
 const key=JSON.stringify(query);const [attempt,setAttempt]=useState(0);
 useEffect(()=>subscribeAccount(()=>setAttempt(n=>n+1)),[]);
 const [state,setState]=useState<{key:string;attempt:number;data:AccountResult<Q['operation']>|null;error:boolean;errorCode?:string}>({key:'',attempt:-1,data:null,error:false});
 useEffect(()=>{if(!query)return;const abort=new AbortController();void load(query,abort.signal).then(data=>{if(!abort.signal.aborted)setState({key,attempt,data,error:false});},e=>{if(!abort.signal.aborted)setState({key,attempt,data:null,error:true,errorCode:e instanceof Error&&e.message==='RATE_LIMITED'?'RATE_LIMITED':undefined});});return()=>abort.abort();
 // The serialized key includes the complete validated query and actor.
 },[key,attempt,load]);
 const current=state.key===key&&state.attempt===attempt&&query!==null;
 return {errorCode:current?state.errorCode:null,data:current?state.data:null,error:current&&state.error,loading:query!==null&&!current,retry:()=>setAttempt(n=>n+1)};
}
