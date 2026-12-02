import {act,renderHook,waitFor} from '@testing-library/react-native';
import {usePendingBooking,useBookingSelection} from '@rantelio/api-client/customer-react';
import type {BookingTransport} from '@rantelio/api-client/customer-react';
import {BookingError,createSecureSessionStorage,writePendingIntent} from '@rantelio/api-client';
import type {BookingConfirmation,PendingBookingIntent} from '@rantelio/contracts';
const user='10000000-0000-4000-8000-000000000003';const other='10000000-0000-4000-8000-000000000004';
const input:PendingBookingIntent={operation:'create',payload:{serviceId:'50000000-0000-4000-8000-000000000001',locationId:'40000000-0000-4000-8000-000000000001',startsAt:'2026-12-10T10:00:00Z',staffId:null,expectedPriceCents:1500,expectedActorId:user,expectedRecoveryToken:null,idempotencyKey:'native-persist-01',source:'mobile'}};
const confirmation:BookingConfirmation={id:'70000000-0000-4000-8000-000000000001',businessId:'30000000-0000-4000-8000-000000000001',locationId:input.payload.locationId,serviceId:input.payload.serviceId,staffId:'60000000-0000-4000-8000-000000000001',startsAt:input.payload.startsAt,endsAt:'2026-12-10T10:30:00Z',priceCents:1500,durationMinutes:30,bufferBeforeMinutes:0,bufferAfterMinutes:15,serviceName:'Fictional haircut',reference:'80000000-0000-4000-8000-000000000001',version:1,source:'mobile',status:'confirmed',policy:{leadMinutes:60,horizonDays:60,slotStepMinutes:15,cancellationCutoffMinutes:1440,policyVersion:0}};
function fixture(){const data=new Map<string,string>();const storage={getItem:jest.fn(async(k:string)=>data.get(k)??null),setItem:jest.fn(async(k:string,v:string)=>{data.set(k,v);}),removeItem:jest.fn(async(k:string)=>{data.delete(k);})};const transport={verifyUser:jest.fn(async()=>user),recovery:jest.fn(async()=>({state:'unknown' as const,token:null,appointment:null,recent:null})),submit:jest.fn(async()=>confirmation)} as unknown as BookingTransport;return {storage,transport,data};}
describe('shared booking mutation on native React',()=>{
 it('routes actual SecureStore chunk damage through settlement before another intent can dispatch',async()=>{
  const {transport}=fixture();const physical=new Map<string,string>();const kv={get:async(k:string)=>physical.get(k)??null,set:async(k:string,v:string)=>{physical.set(k,v);},remove:async(k:string)=>{physical.delete(k);}};const storage=createSecureSessionStorage(kv,'native-recovery',{strictBookingRecovery:true});
  await writePendingIntent(storage,user,input);physical.delete(`native-recovery.rantelio.booking.v1.${user}.a.0`);let token:string|null=null;
  jest.mocked(transport.recovery).mockImplementation(async query=>{if(query.mode==='settle')token='90000000-0000-4000-8000-000000000001';return {state:query.mode==='settle'?'settled':'unknown',token,appointment:null,recent:null};});
  const hook=await renderHook(()=>usePendingBooking(transport,storage,user));await waitFor(()=>expect(hook.result.current.issue).toBe('corrupt'));await act(async()=>{await hook.result.current.run(input);});expect(transport.submit).not.toHaveBeenCalled();
  await act(async()=>{await hook.result.current.inspect();});await act(async()=>{await hook.result.current.inspect('settle');});await act(async()=>{await hook.result.current.acknowledge();});expect(physical.size).toBe(0);
  await act(async()=>{await hook.result.current.run({...input,payload:{...input.payload,idempotencyKey:'new-after-chunk-recovery'}});});expect(transport.submit).toHaveBeenCalledTimes(1);expect(hook.result.current.confirmation?.id).toBe(confirmation.id);
 });
 it('resolves a corrupted envelope through explicit settlement and acknowledgment before new booking',async()=>{
  const {storage,transport,data}=fixture();const key=`rantelio.booking.v1.${user}`;data.set(key,'{broken');const token='90000000-0000-4000-8000-000000000001';let settled=false;
  jest.mocked(transport.recovery).mockImplementation(async query=>{if(query.mode==='settle')settled=true;return {state:query.mode==='settle'?'settled':'unknown',token:settled?token:null,appointment:null,recent:null};});
  const hook=await renderHook(()=>usePendingBooking(transport,storage,user));await waitFor(()=>expect(hook.result.current.issue).toBe('corrupt'));expect(hook.result.current.blocked).toBe(true);
  await act(async()=>{await hook.result.current.run(input);await hook.result.current.acknowledge();});expect(transport.submit).not.toHaveBeenCalled();expect(data.get(key)).toBe('{broken');
  await act(async()=>{await hook.result.current.inspect();});expect(hook.result.current.canClear).toBe(false);expect(transport.recovery).toHaveBeenLastCalledWith({mode:'inspect',expectedActorId:user,identity:null});
  await act(async()=>{await hook.result.current.inspect('settle');});expect(hook.result.current.canClear).toBe(true);expect(data.get(key)).toBe('{broken');
  await act(async()=>{await hook.result.current.acknowledge();});expect(hook.result.current.blocked).toBe(false);expect(data.has(key)).toBe(false);
  await act(async()=>{await hook.result.current.run(input);});expect(transport.submit).toHaveBeenCalledTimes(1);expect(transport.submit).toHaveBeenCalledWith({operation:'create',payload:{...input.payload,expectedRecoveryToken:token}});
 });
 it('does not retry a definitive key conflict and restores normal mutations only after reviewed acknowledgment',async()=>{
  const {storage,transport,data}=fixture();jest.mocked(transport.submit).mockRejectedValueOnce(new BookingError('IDEMPOTENCY_CONFLICT'));
  const appointment={...confirmation,businessName:'Fictional studio',businessSlug:'fictional-studio',address:'Fictional road',city:'Limassol',staffName:'Fictional provider'};
  const hook=await renderHook(()=>usePendingBooking(transport,storage,user));await waitFor(()=>expect(hook.result.current.ready).toBe(true));await act(async()=>{await hook.result.current.run(input);});expect(hook.result.current.issue).toBe('conflict');
  await act(async()=>{await hook.result.current.run();});expect(transport.submit).toHaveBeenCalledTimes(1);expect(data.size).toBe(1);
  jest.mocked(transport.recovery).mockResolvedValue({state:'recorded',token:null,appointment,recent:null});await act(async()=>{await hook.result.current.inspect();});expect(hook.result.current.canClear).toBe(true);expect(data.size).toBe(1);
  await act(async()=>{await hook.result.current.acknowledge();});expect(data.size).toBe(0);
  await act(async()=>{await hook.result.current.run({...input,payload:{...input.payload,idempotencyKey:'explicit-new-intent'}});});expect(transport.submit).toHaveBeenCalledTimes(2);
 });
 it('does not clear an unresolved network request or clear bytes replaced after inspection',async()=>{
  const {storage,transport,data}=fixture();jest.mocked(transport.submit).mockRejectedValue(new BookingError('TEMPORARY_FAILURE'));
  const hook=await renderHook(()=>usePendingBooking(transport,storage,user));await waitFor(()=>expect(hook.result.current.ready).toBe(true));await act(async()=>{await hook.result.current.run(input);});const key=`rantelio.booking.v1.${user}`;const raw=data.get(key);
  jest.mocked(transport.recovery).mockResolvedValue({state:'unresolved',token:null,appointment:null,recent:null});await act(async()=>{await hook.result.current.inspect();});await act(async()=>{await hook.result.current.acknowledge();});expect(data.get(key)).toBe(raw);expect(transport.submit).toHaveBeenCalledTimes(1);
  jest.mocked(transport.recovery).mockResolvedValue({state:'retired',token:'90000000-0000-4000-8000-000000000001',appointment:null,recent:null});await act(async()=>{await hook.result.current.inspect();});data.set(key,'new-corrupt-record');await act(async()=>{await hook.result.current.acknowledge();});expect(data.get(key)).toBe('new-corrupt-record');expect(hook.result.current.issue).toBe('corrupt');
 });
 it('hides a late recovery response after switching accounts and never clears the former account record',async()=>{
  const {storage,transport,data}=fixture();data.set(`rantelio.booking.v1.${user}`,'{broken');let resolve!:(value:Awaited<ReturnType<BookingTransport['recovery']>>)=>void;jest.mocked(transport.recovery).mockImplementation(()=>new Promise(r=>{resolve=r;}));
  const hook=await renderHook(({id}:{id:string})=>usePendingBooking(transport,storage,id),{initialProps:{id:user}});await waitFor(()=>expect(hook.result.current.issue).toBe('corrupt'));let pending!:Promise<unknown>;await act(async()=>{pending=hook.result.current.inspect();});await waitFor(()=>expect(transport.recovery).toHaveBeenCalledTimes(1));await hook.rerender({id:other});
  await act(async()=>{resolve({state:'settled',token:'90000000-0000-4000-8000-000000000001',appointment:null,recent:null});await pending;});expect(hook.result.current.reconciliation).toBeNull();expect(hook.result.current.pending).toBeNull();expect(data.get(`rantelio.booking.v1.${user}`)).toBe('{broken');
 });
 it('keeps corrupted bytes after a lost settlement response until a newly reviewed settlement succeeds',async()=>{
  const {storage,transport,data}=fixture();const key=`rantelio.booking.v1.${user}`;data.set(key,'{broken');let token:string|null=null;let lose=true;
  jest.mocked(transport.recovery).mockImplementation(async query=>{if(query.mode==='settle'){token='90000000-0000-4000-8000-000000000001';if(lose){lose=false;throw new BookingError('TEMPORARY_FAILURE');}return {state:'settled',token,appointment:null,recent:null};}return {state:'unknown',token,appointment:null,recent:null};});
  const hook=await renderHook(()=>usePendingBooking(transport,storage,user));await waitFor(()=>expect(hook.result.current.issue).toBe('corrupt'));await act(async()=>{await hook.result.current.inspect();});await act(async()=>{await hook.result.current.inspect('settle');});expect(hook.result.current.canClear).toBe(false);expect(data.get(key)).toBe('{broken');
  await act(async()=>{await hook.result.current.inspect();});await act(async()=>{await hook.result.current.inspect('settle');});await act(async()=>{await hook.result.current.acknowledge();});expect(data.size).toBe(0);expect(transport.submit).not.toHaveBeenCalled();
 });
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
