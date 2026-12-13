import {useEffect,useState} from 'react';
import {AvailabilityDaysError,getAvailabilityDays,shiftLocalDate} from '@rantelio/api-client';
import type {BookingInventory} from '@rantelio/contracts';
import {bookingTransport} from '../lib/booking-client';
import {authClient} from '../lib/auth-client';
import {loadOfferDays,shiftMonth} from './booking-calendar-model';
import type {DayStates} from './booking-calendar-model';

export function useCalendarDays(scope:{businessId:string;locationId:string;serviceId:string;staffId:string},month:string,min:string,max:string,inventory:BookingInventory|null){
 const [attempt,setAttempt]=useState(0);
 const key=JSON.stringify([scope.businessId,scope.locationId,scope.serviceId,scope.staffId,month,min,max,attempt]);
 const [state,setState]=useState<{key:string;days:DayStates;limited:boolean;error:boolean}|null>(null);
 useEffect(()=>{
  if(!inventory||!authClient||!scope.locationId||!scope.serviceId||!scope.staffId)return;
  const abort=new AbortController();let expiry:ReturnType<typeof setTimeout>|undefined;
  const start=month>min?month:min;const last=shiftLocalDate(shiftMonth(month,1),-1);const end=last<max?last:max;
  if(start>end)return;
  void (async()=>{
   try{
    let days:DayStates={};let limited=false;
    const query={...scope,staffId:scope.staffId==='any'?null:scope.staffId,dateFrom:start,dateTo:end};
    try{const summary=await getAvailabilityDays(authClient!,query,abort.signal);if(!summary)throw new Error('INELIGIBLE_SELECTION');days=Object.fromEntries(summary.days.map(d=>[d.date,d.state]));}
    catch(error){
     if(!(error instanceof AvailabilityDaysError)||error.code!=='NOT_INSTALLED')throw error;
     limited=true;days=await loadOfferDays(bookingTransport.search,query,start,end,abort.signal);
    }
    if(abort.signal.aborted)return;
    setState({key,days,limited,error:false});
    // At most30seconds old, only this mounted identity/month. No persistent public cache.
    expiry=setTimeout(()=>{if(!abort.signal.aborted)setAttempt(n=>n+1);},30000);
   }catch{if(!abort.signal.aborted)setState({key,days:{},limited:false,error:true});}
  })();
  return()=>{abort.abort();if(expiry)clearTimeout(expiry);};
  // key includes every captured selection, bounds and retry; inventory readiness starts initial load.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[key,!!inventory]);
 return {days:state?.key===key?state.days:{},limited:state?.key===key&&state.limited,error:state?.key===key&&state.error,loading:!!inventory&&state?.key!==key,retry:()=>setAttempt(n=>n+1)};
}
