import {act,renderHook,waitFor} from '@testing-library/react-native';
import {usePendingBooking,useBookingSelection} from '@rantelio/api-client/customer-react';
import type {BookingTransport} from '@rantelio/api-client/customer-react';
import {BookingError} from '@rantelio/api-client';
import type {BookingConfirmation,PendingBookingIntent} from '@rantelio/contracts';
const user='10000000-0000-4000-8000-000000000003';const other='10000000-0000-4000-8000-000000000004';
const input:PendingBookingIntent={operation:'create',payload:{serviceId:'50000000-0000-4000-8000-000000000001',locationId:'40000000-0000-4000-8000-000000000001',startsAt:'2026-12-10T10:00:00Z',staffId:null,expectedPriceCents:1500,expectedActorId:user,idempotencyKey:'native-persist-01',source:'mobile'}};
const confirmation:BookingConfirmation={id:'70000000-0000-4000-8000-000000000001',businessId:'30000000-0000-4000-8000-000000000001',locationId:input.payload.locationId,serviceId:input.payload.serviceId,staffId:'60000000-0000-4000-8000-000000000001',startsAt:input.payload.startsAt,endsAt:'2026-12-10T10:30:00Z',priceCents:1500,durationMinutes:30,bufferBeforeMinutes:0,bufferAfterMinutes:15,serviceName:'Fictional haircut',reference:'80000000-0000-4000-8000-000000000001',version:1,source:'mobile',status:'confirmed',policy:{leadMinutes:60,horizonDays:60,slotStepMinutes:15,cancellationCutoffMinutes:1440,policyVersion:0}};
function fixture(){const data=new Map<string,string>();const storage={getItem:jest.fn(async(k:string)=>data.get(k)??null),setItem:jest.fn(async(k:string,v:string)=>{data.set(k,v);}),removeItem:jest.fn(async(k:string)=>{data.delete(k);})};const transport={verifyUser:jest.fn(async()=>user),submit:jest.fn(async()=>confirmation)} as unknown as BookingTransport;return {storage,transport,data};}
describe('shared booking mutation on native React',()=>{
 it('invalidates an in-flight prepared intent when the visible selection changes',async()=>{
  const {transport}=fixture();const policy=confirmation.policy;
  const inventory={businessId:confirmation.businessId,serverNow:'2026-12-02T00:00:00Z',policy,options:[{locationId:confirmation.locationId,address:'Fictional road',city:'Limassol',district:'Limassol',serviceId:confirmation.serviceId,serviceName:confirmation.serviceName,description:'Synthetic',priceCents:1500,durationMinutes:30,staffId:confirmation.staffId,staffName:'Fictional provider'}]};
  transport.inventory=jest.fn(async()=>inventory);transport.search=jest.fn(async()=>({offers:[{businessId:confirmation.businessId,businessSlug:'fictional-native',businessName:'Fictional native',locationId:confirmation.locationId,city:'Limassol',district:'Limassol',serviceId:confirmation.serviceId,serviceName:confirmation.serviceName,staffId:confirmation.staffId,staffPublicName:'Fictional provider',startsAt:confirmation.startsAt,endsAt:confirmation.endsAt,localStart:'2026-12-10T12:00',timezone:'Europe/Nicosia' as const,utcOffsetMinutes:120 as const,priceCents:1500,durationMinutes:30}],nextCursor:null}));
  const hook=await renderHook(()=>useBookingSelection(transport,confirmation.businessId,{locationId:confirmation.locationId,serviceId:confirmation.serviceId,date:'2026-12-10'}));await waitFor(()=>expect(hook.result.current.offers).toHaveLength(1));await act(async()=>hook.result.current.change({startsAt:confirmation.startsAt}));await act(async()=>{await hook.result.current.reviewSelection();});expect(hook.result.current.review).not.toBeNull();
  let resolve!:(value:typeof inventory)=>void;jest.mocked(transport.inventory).mockImplementationOnce(()=>new Promise(r=>{resolve=r;}));let result!:Promise<unknown>;
  await act(async()=>{result=hook.result.current.prepare('mobile','generation-test');});await act(async()=>{hook.result.current.change({date:'2026-12-11'});resolve(inventory);});expect(await result).toBeNull();
 });
 it('persists before dispatch and recovers identical key/payload after uncertain response and remount',async()=>{
  const {storage,transport,data}=fixture();jest.mocked(transport.submit).mockRejectedValueOnce(new BookingError('TEMPORARY_FAILURE'));
  const first=await renderHook(()=>usePendingBooking(transport,storage,user));await waitFor(()=>expect(first.result.current.ready).toBe(true));
  await act(async()=>{await first.result.current.run(input);});expect(data.size).toBe(1);expect(first.result.current.pending).toEqual(input);expect(first.result.current.confirmation).toBeNull();
  await first.unmount();const next=await renderHook(()=>usePendingBooking(transport,storage,user));await waitFor(()=>expect(next.result.current.pending).toEqual(input));
  await act(async()=>{await next.result.current.run();});expect(transport.submit).toHaveBeenNthCalledWith(1,input);expect(transport.submit).toHaveBeenNthCalledWith(2,input);expect(next.result.current.confirmation?.id).toBe(confirmation.id);expect(data.size).toBe(0);
 });
 it('blocks duplicate clicks while an actual dispatch is pending',async()=>{
  const {storage,transport}=fixture();let resolve!:(value:BookingConfirmation)=>void;jest.mocked(transport.submit).mockImplementation(()=>new Promise(r=>{resolve=r;}));
  const hook=await renderHook(()=>usePendingBooking(transport,storage,user));await waitFor(()=>expect(hook.result.current.ready).toBe(true));let first!:Promise<unknown>;
  await act(async()=>{first=hook.result.current.run(input);});await waitFor(()=>expect(transport.submit).toHaveBeenCalledTimes(1));
  await act(async()=>{await hook.result.current.run(input);});expect(transport.submit).toHaveBeenCalledTimes(1);await act(async()=>{resolve(confirmation);await first;});
 });
 it('clears a definitive slot rejection and never marks it confirmed',async()=>{
  const {storage,transport,data}=fixture();jest.mocked(transport.submit).mockRejectedValue(new BookingError('SLOT_TAKEN'));
  const hook=await renderHook(()=>usePendingBooking(transport,storage,user));await waitFor(()=>expect(hook.result.current.ready).toBe(true));await act(async()=>{await hook.result.current.run(input);});
  expect(data.size).toBe(0);expect(hook.result.current.pending).toBeNull();expect(hook.result.current.confirmation).toBeNull();expect(hook.result.current.error).toBe('SLOT_TAKEN');
 });
 it('hides another account pending intent immediately and does not dispatch after session revocation',async()=>{
  const {storage,transport}=fixture();jest.mocked(transport.submit).mockRejectedValue(new BookingError('TEMPORARY_FAILURE'));
  const hook=await renderHook(({id}:{id:string|null})=>usePendingBooking(transport,storage,id),{initialProps:{id:user as string|null}});await waitFor(()=>expect(hook.result.current.ready).toBe(true));await act(async()=>{await hook.result.current.run(input);});
  await hook.rerender({id:other});expect(hook.result.current.pending).toBeNull();await waitFor(()=>expect(hook.result.current.ready).toBe(true));
  jest.mocked(transport.submit).mockClear();jest.mocked(transport.verifyUser).mockResolvedValue(null);await act(async()=>{await hook.result.current.run(input);});expect(transport.submit).not.toHaveBeenCalled();expect(hook.result.current.error).toBe('UNAUTHENTICATED');
 });
 it('does not send a mutation when durable storage fails',async()=>{
  const {storage,transport}=fixture();storage.setItem.mockRejectedValue(new Error('storage disabled'));
  const hook=await renderHook(()=>usePendingBooking(transport,storage,user));await waitFor(()=>expect(hook.result.current.ready).toBe(true));await act(async()=>{await hook.result.current.run(input);});expect(transport.submit).not.toHaveBeenCalled();expect(hook.result.current.confirmation).toBeNull();
 });
});
