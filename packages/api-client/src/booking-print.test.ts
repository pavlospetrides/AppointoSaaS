import {describe,it,expect} from 'vitest';
import {offerBookingPrint,claimBookingPrint,claimManagementBookingPrint} from './booking-print';
import type {BookingConfirmation} from '@rantelio/contracts';
const actor='10000000-0000-4000-8000-000000000001';
const booking=(id:string)=>({id,businessId:actor,locationId:actor,serviceId:actor,staffId:actor,reference:id,status:'confirmed',source:'mobile',version:1,startsAt:'2026-12-23T10:00:00Z',endsAt:'2026-12-23T10:30:00Z',priceCents:1890,durationMinutes:30,bufferBeforeMinutes:0,bufferAfterMinutes:0,serviceName:'Actual service',policy:{leadMinutes:0,horizonDays:60,slotStepMinutes:15,cancellationCutoffMinutes:0,policyVersion:1}} as BookingConfirmation);
const storage=()=>{const values=new Map<string,string>();return {values,getItem:async(key:string)=>values.get(key)??null,setItem:async(key:string,value:string)=>{values.set(key,value);},removeItem:async(key:string)=>{values.delete(key);}};};
describe('persisted booking print eligibility',()=>{
 it('does not trust a confirmation URL or a failed booking to authorize printing',async()=>{expect(await claimBookingPrint(storage(),actor,actor)).toBe(false);});
 it('claims a successful new booking once despite duplicate or retried receipts and rerenders',async()=>{
  const b=booking('30000000-0000-4000-8000-000000000001'),s=storage();offerBookingPrint(actor,b);offerBookingPrint(actor,b);
  expect(await claimBookingPrint(s,actor,b.id)).toBe(true);expect([...s.values.values()]).toEqual(['1']);offerBookingPrint(actor,b);expect(await claimBookingPrint(s,actor,b.id)).toBe(false);
 });
 it('does not print cancellations, reschedules or manual bookings',async()=>{
  for(const [index,patch]of [{status:'cancelled'},{version:2},{source:'manual'}].entries()){const b={...booking(`30000000-0000-4000-8000-00000000000${index+2}`),...patch} as BookingConfirmation;offerBookingPrint(actor,b);expect(await claimBookingPrint(storage(),actor,b.id)).toBe(false);}
 });
 it('keeps actors isolated and fails closed if consumption cannot persist',async()=>{
  const b=booking('30000000-0000-4000-8000-000000000006');offerBookingPrint(actor,b);expect(await claimBookingPrint(storage(),b.businessId+'-other',b.id)).toBe(false);
  expect(await claimBookingPrint({...storage(),setItem:async()=>{throw Error('offline storage');}},actor,b.id)).toBe(false);
 });
});

it('claims manual confirmation once in its exact actor/business scope',async()=>{
 const s=storage(),result={...booking('30000000-0000-4000-8000-000000000088'),source:'manual' as const};
 expect(await claimManagementBookingPrint(s,actor,'other',result)).toBe(false);
 expect(await claimManagementBookingPrint(s,actor,result.businessId,result)).toBe(true);
 expect(await claimManagementBookingPrint(s,actor,result.businessId,result)).toBe(false);
 expect(await claimManagementBookingPrint(s,actor,result.businessId,{...result,id:'30000000-0000-4000-8000-000000000087',version:2})).toBe(false);
});
