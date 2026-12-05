import {act,renderHook,waitFor} from '@testing-library/react-native';
import {usePendingBooking,useBookingSelection,useMarketplace,useAccountResource} from '@rantelio/api-client/customer-react';
import type {BookingTransport} from '@rantelio/api-client/customer-react';
import {BookingError} from '@rantelio/api-client';
import type {PendingBookingIntent} from '@rantelio/contracts';
const actor='10000000-0000-4000-8000-000000000003';
const intent:PendingBookingIntent={operation:'create',payload:{source:'mobile',staffId:null,expectedRecoveryToken:null,expectedActorId:actor,serviceId:actor,locationId:actor,startsAt:'2026-12-10T10:00:00Z',expectedPriceCents:1500,idempotencyKey:'rate-saved-request'}};
it('retains the exact saved booking on quota rejection and does not retry automatically',async()=>{
 const values=new Map<string,string>();const storage={getItem:async(k:string)=>values.get(k)??null,setItem:async(k:string,v:string)=>{values.set(k,v);},removeItem:async(k:string)=>{values.delete(k);}};
 const transport={verifyUser:async()=>actor,recovery:async()=>({state:'unknown',token:null,appointment:null,recent:null}),submit:jest.fn(async()=>{throw new BookingError('RATE_LIMITED');})} as unknown as BookingTransport;
 const hook=await renderHook(()=>usePendingBooking(transport,storage,actor));await waitFor(()=>expect(hook.result.current.ready).toBe(true));
 await act(async()=>{await hook.result.current.run(intent);});
 expect(hook.result.current.error).toBe('RATE_LIMITED');expect(hook.result.current.pending).toEqual(intent);expect(values.size).toBe(1);expect(transport.submit).toHaveBeenCalledTimes(1);expect(hook.result.current.confirmation).toBeNull();
});
it('preserves inventory quota errors in the shared booking selection hook',async()=>{
 const transport={inventory:async()=>{throw new BookingError('RATE_LIMITED');}} as unknown as BookingTransport;
 const hook=await renderHook(()=>useBookingSelection(transport,actor));await waitFor(()=>expect(hook.result.current.loading).toBe(false));expect(hook.result.current.error).toBe('RATE_LIMITED');
});
it('preserves marketplace quota errors for localized presentation',async()=>{
 const load=async()=>{throw Error('RATE_LIMITED');};
 const hook=await renderHook(()=>useMarketplace(load,{}));await waitFor(()=>expect(hook.result.current.error).toBe(true));expect(hook.result.current.errorCode).toBe('RATE_LIMITED');
});
it('preserves account quota errors for localized presentation',async()=>{
 const load=async()=>{throw Error('RATE_LIMITED');};
 const hook=await renderHook(()=>useAccountResource(load,{operation:'profile',expectedActorId:actor}));await waitFor(()=>expect(hook.result.current.error).toBe(true));expect(hook.result.current.errorCode).toBe('RATE_LIMITED');
});
