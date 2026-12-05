import {useEffect,useRef,useState} from 'react';
import type {AvailabilityOffer,AvailabilityQuery,BookingConfirmation,BookingInventory,CustomerAppointmentQuery,PendingBookingIntent} from '@rantelio/contracts';
import {createBookingSchema} from '@rantelio/contracts';
import {BookingError} from './booking';
import {cyprusDate,loadAllSlots} from './customer-booking';

export type CustomerTransport={
 inventory:(businessId:string,signal?:AbortSignal)=>Promise<BookingInventory|null>;
 search:(query:AvailabilityQuery,signal?:AbortSignal)=>Promise<{offers:AvailabilityOffer[];nextCursor:string|null}>;
 rescheduleSearch:(id:string,version:number,query:AvailabilityQuery&{expectedActorId?:string},signal?:AbortSignal)=>Promise<{offers:AvailabilityOffer[];nextCursor:string|null}>;
 submit:(intent:PendingBookingIntent)=>Promise<BookingConfirmation>;
 recovery:(query:import('@rantelio/contracts').BookingRecoveryQuery)=>Promise<import('@rantelio/contracts').BookingRecoveryResult>;
 verifyUser:()=>Promise<string|null>;
};
// The list transport is separately typed to avoid platform or React cache coupling.
export type BookingTransport=CustomerTransport & {appointments:(query:CustomerAppointmentQuery,signal?:AbortSignal)=>Promise<{appointments:import('@rantelio/contracts').CustomerAppointment[];nextOffset:number|null}>};
export {usePendingBooking} from './booking-recovery-react';
export type {PendingBookingRecovery} from './booking-recovery-react';

export type BookingSelection={locationId:string;serviceId:string;staffId:string;date:string;startsAt:string};
export const emptyBookingSelection=():BookingSelection=>({locationId:'',serviceId:'',staffId:'any',date:cyprusDate(),startsAt:''});
/** Shared orchestration only; SQL generates every offer. Screens retain native UI. */
export function useBookingSelection(transport:BookingTransport,businessId:string,initial:Partial<BookingSelection>={}){
 const [selection,setSelection]=useState<BookingSelection>(()=>({...emptyBookingSelection(),...initial}));
 const [inventory,setInventory]=useState<BookingInventory|null>(null);const [offers,setOffers]=useState<AvailabilityOffer[]>([]);
 const [loading,setLoading]=useState(true);const [error,setError]=useState<string|null>(null);const [refresh,setRefresh]=useState(0);
 const [review,setReview]=useState<{offer:AvailabilityOffer;policy:BookingInventory['policy']}|null>(null);
 const generation=useRef(0);
 useEffect(()=>{const abort=new AbortController();let active=true;
  void (async()=>{setLoading(true);setError(null);
   try{const data=await transport.inventory(businessId,abort.signal);if(!active)return;setInventory(data);
    setSelection(s=>{const place=data?.options.some(o=>o.locationId===s.locationId)?s.locationId:data?.options[0]?.locationId??'';
     const service=data?.options.some(o=>o.locationId===place&&o.serviceId===s.serviceId)?s.serviceId:'';
     const staff=s.staffId==='any'||data?.options.some(o=>o.locationId===place&&o.serviceId===service&&o.staffId===s.staffId)?s.staffId:'';
     return {...s,locationId:place,serviceId:service,staffId:staff};});
   }catch(e){if(active)setError(e instanceof BookingError?e.code:'TEMPORARY_FAILURE');}finally{if(active)setLoading(false);}
  })();return ()=>{active=false;abort.abort();};
 },[businessId,transport,refresh]);
 const {locationId,serviceId,staffId,date}=selection;
 useEffect(()=>{const abort=new AbortController();const request=++generation.current;
  void (async()=>{setOffers([]);setReview(null);if(!locationId||!serviceId||!staffId||!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
   setLoading(true);setError(null);
   try{const values=await loadAllSlots(cursor=>transport.search({businessId,locationId,serviceId,staffId:staffId==='any'?null:staffId,dateFrom:date,dateTo:date,limit:50,cursor},abort.signal));
    if(request===generation.current&&!abort.signal.aborted){setOffers(values);setSelection(s=>({...s,startsAt:values.some(o=>o.startsAt===s.startsAt)?s.startsAt:''}));}
   }catch(e){if(!abort.signal.aborted)setError(e instanceof BookingError?e.code:'TEMPORARY_FAILURE');}finally{if(!abort.signal.aborted)setLoading(false);}
  })();return ()=>{++generation.current;abort.abort();};
 },[businessId,locationId,serviceId,staffId,date,transport,refresh]);
 const change=(patch:Partial<BookingSelection>)=>{++generation.current;setReview(null);setSelection(s=>({...s,...patch,startsAt:patch.startsAt??''}));};
 const reviewSelection=async()=>{
  const revision=++generation.current;setLoading(true);setError(null);setReview(null);
  try{
   const fresh=await transport.inventory(businessId);if(revision!==generation.current)return;
   if(!fresh)throw new BookingError('SLOT_TAKEN');setInventory(fresh);
   const values=await loadAllSlots(cursor=>transport.search({businessId,locationId,serviceId,staffId:staffId==='any'?null:staffId,dateFrom:date,dateTo:date,limit:50,cursor}));
   if(revision!==generation.current)return;setOffers(values);
   const offer=values.find(o=>o.startsAt===selection.startsAt&&(staffId==='any'||o.staffId===staffId));
   if(!offer)throw new BookingError('SLOT_TAKEN');setReview({offer,policy:fresh.policy});
  }catch(e){if(revision===generation.current){setError(e instanceof BookingError?e.code:'TEMPORARY_FAILURE');setReview(null);}}
  finally{if(revision===generation.current)setLoading(false);}
 };
 const prepare=async(source:'web'|'mobile',idempotencyKey:string):Promise<PendingBookingIntent|null>=>{
  if(!review)return null;
  const revision=generation.current;
  const fresh=await transport.inventory(businessId);
  if(revision!==generation.current)return null;
  const option=fresh?.options.find(o=>o.locationId===locationId&&o.serviceId===serviceId&&(staffId==='any'||o.staffId===staffId));
  if(!fresh||!option){setInventory(fresh);setOffers([]);setReview(null);setError('SLOT_TAKEN');return null;}
  if(option.priceCents!==review.offer.priceCents||option.durationMinutes!==review.offer.durationMinutes||JSON.stringify(fresh.policy)!==JSON.stringify(review.policy)){
   setInventory(fresh);setReview(null);setError('PRICE_CHANGED');return null;
  }
  return {operation:'create',payload:createBookingSchema.parse({locationId,serviceId,staffId:staffId==='any'?null:staffId,startsAt:review.offer.startsAt,expectedPriceCents:review.offer.priceCents,expectedPolicy:review.policy,expectedDurationMinutes:review.offer.durationMinutes,expectedServiceName:review.offer.serviceName,idempotencyKey,source})};
 };
 return {selection,inventory,offers,loading,error,review,change,reviewSelection,prepare,retry:()=>setRefresh(n=>n+1),clearReview:()=>setReview(null)};
}
export {useMarketplace,useUpcomingAppointment} from './marketplace-react';
export {useAccountResource} from './account-react.ts';
export {useNotificationInbox} from './notifications-react.ts';
