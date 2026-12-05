import {afterEach,describe,it,expect,vi} from 'vitest';
import {createBooking,rescheduleBooking,cancelBooking,searchAvailableAppointments,searchRescheduleAvailability,searchMarketplace,customerAccount} from '@rantelio/api-client';
import {bookingErrorCodeSchema} from '@rantelio/contracts';
import {messages} from '@rantelio/i18n';
import {bookingRead} from '../apps/web/src/booking/transport';
import {accountTransport} from '../apps/web/src/account/transport';
import {POST as bookingPost} from '../apps/web/app/api/customer-booking/route';
import {POST as accountPost} from '../apps/web/app/api/customer-account/route';
import {POST as adminPost} from '../apps/web/app/api/admin/route';
import {GET as marketplaceGet} from '../apps/web/app/api/marketplace/route';

const actor='10000000-0000-4000-8000-000000000003';
const failure={data:null,error:{message:'RATE_LIMITED',code:'P0001',details:'private quota accounting'}};
const client={rpc:()=>Promise.resolve(failure)} as never;
vi.mock('../apps/web/src/auth/server',()=>({authOrigin:()=> 'https://rantelio.invalid',serverAuth:async()=>({rpc:()=>Object.assign(Promise.resolve({data:null,error:{message:'RATE_LIMITED',code:'P0001'}}),{abortSignal:()=>Promise.resolve({data:null,error:{message:'RATE_LIMITED',code:'P0001'}})}),auth:{getUser:async()=>({data:{user:{id:'10000000-0000-4000-8000-000000000003'}},error:null})}})}));
afterEach(()=>vi.unstubAllGlobals());
const create={serviceId:'50000000-0000-4000-8000-000000000001',locationId:'40000000-0000-4000-8000-000000000001',startsAt:'2026-12-10T10:00:00Z',expectedPriceCents:1500,idempotencyKey:'quota-booking-01'};
const query={dateFrom:'2026-12-07',dateTo:'2026-12-07'};
describe('quota errors stay explicit and safe across adapters',()=>{
 it('admits RATE_LIMITED as a stable booking error',()=>expect(bookingErrorCodeSchema.safeParse('RATE_LIMITED').success).toBe(true));
 it.each([
  ['create',()=>createBooking(client,create)],
  ['reschedule',()=>rescheduleBooking(client,{id:actor,expectedVersion:1,startsAt:create.startsAt,expectedPriceCents:1500,idempotencyKey:'quota-reschedule-01'})],
  ['cancel',()=>cancelBooking(client,{id:actor,expectedVersion:1,idempotencyKey:'quota-cancel-01'})],
  ['availability',()=>searchAvailableAppointments(client,query)],
  ['reschedule availability',()=>searchRescheduleAvailability(client,actor,1,query)],
  ['marketplace',()=>searchMarketplace(client,{})],
  ['account',()=>customerAccount(client,{operation:'profile',expectedActorId:actor})],
 ] as const)('preserves %s rate limit without database details',async(_,run)=>{
  await expect(run()).rejects.toMatchObject({message:'RATE_LIMITED'});
 });
 it.each(['en','el'] as const)('provides %s retry guidance distinct from uncertain outcomes',locale=>{
  const copy=messages[locale]['bookingError_RATE_LIMITED' as keyof typeof messages.en];
  expect(typeof copy).toBe('string');expect(copy).not.toBe(messages[locale].bookingError_TEMPORARY_FAILURE);
  expect(copy).not.toContain('\uFFFD');expect(copy).toMatch(locale==='el'?/Περιμένετε/:/Wait/);
 });
 it('preserves the booking error through the web transport',async()=>{
  vi.stubGlobal('fetch',async()=>Response.json({error:'RATE_LIMITED'},{status:429}));
  await expect(bookingRead({operation:'search',query})).rejects.toMatchObject({code:'RATE_LIMITED'});
 });
 it('preserves the account error through the web transport',async()=>{
  vi.stubGlobal('fetch',async()=>Response.json({error:'RATE_LIMITED'},{status:429}));
  await expect(accountTransport({operation:'profile',expectedActorId:actor})).rejects.toThrow('RATE_LIMITED');
 });
 it.each([
  ['booking',bookingPost,{operation:'search',query}],
  ['account',accountPost,{operation:'profile',expectedActorId:actor}],
  ['admin',adminPost,{operation:'access',expectedActorId:actor}],
  ['admin verification gate',adminPost,{operation:'mfaStatus',expectedActorId:actor}],
 ] as const)('returns HTTP 429 for %s quota rejection',async(_,post,payload)=>{
  const r=await post(new Request('https://rantelio.invalid/api/test',{method:'POST',headers:{origin:'https://rantelio.invalid','content-type':'application/json'},body:JSON.stringify(payload)}));
  expect(r.status).toBe(429);expect(await r.json()).toEqual({error:'RATE_LIMITED'});
 });
 it('returns HTTP 429 for public marketplace quota rejection',async()=>{
  const r=await marketplaceGet(new Request('https://rantelio.invalid/api/marketplace'));
  expect(r.status).toBe(429);expect(await r.json()).toEqual({error:'RATE_LIMITED'});
 });
});
