import {useEffect,useState} from 'react';
import type {MarketplacePage,MarketplaceQuery} from '@rantelio/contracts';
/** No shared cache: public search never stores private appointment/session data. */
export function useMarketplace(load:(q:MarketplaceQuery,signal:AbortSignal)=>Promise<MarketplacePage>,query:MarketplaceQuery,enabled=true){
 const key=JSON.stringify(query);const [attempt,setAttempt]=useState(0);
 const requestKey=`${key}:${attempt}:${enabled}`;
 const [state,setState]=useState<{key:string;data?:MarketplacePage;error:boolean;errorCode?:string}>({key:'',error:false});
 useEffect(()=>{const abort=new AbortController();let current=true;if(!enabled)return()=>abort.abort();
  void load(query,abort.signal).then(data=>{if(current)setState({key:requestKey,data,error:false});},e=>{if(current)setState({key:requestKey,error:true,errorCode:e instanceof Error&&e.message==='RATE_LIMITED'?'RATE_LIMITED':undefined});});
  return ()=>{current=false;abort.abort();};
  // Every captured filter is represented by key; loaders are platform adapters.
 },[requestKey]);
 return {errorCode:enabled&&state.key===requestKey?state.errorCode:null,data:enabled&&state.key===requestKey?state.data:undefined,error:enabled&&state.key===requestKey&&state.error,loading:enabled&&state.key!==requestKey,retry:()=>setAttempt(n=>n+1)};
}
export function useUpcomingAppointment(transport:import('./customer-react').BookingTransport,actor:string|null){
 const [state,setState]=useState<{actor:string;appointment:import('@rantelio/contracts').CustomerAppointment}|null>(null);
 useEffect(()=>{const abort=new AbortController();let current=true;
  if(actor)void transport.appointments({view:'upcoming',limit:1,expectedActorId:actor},abort.signal).then(p=>{if(current)setState(p.appointments[0]?{actor,appointment:p.appointments[0]}:null);},()=>{if(current)setState(null);});
  return()=>{current=false;abort.abort();};
 },[transport,actor]);
 return actor&&state?.actor===actor?state.appointment:null;
}
