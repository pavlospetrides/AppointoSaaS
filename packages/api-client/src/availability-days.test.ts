import {describe,it,expect,vi} from 'vitest';
import {getAvailabilityDays,AvailabilityDaysError} from './availability-days';
const query={businessId:'30000000-0000-4000-8000-000000000001',locationId:'40000000-0000-4000-8000-000000000001',serviceId:'50000000-0000-4000-8000-000000000001',dateFrom:'2026-12-01',dateTo:'2026-12-02'};
const data={serverNow:'2026-12-01T00:00:00Z',timezone:'Europe/Nicosia',days:[{date:'2026-12-01',state:'available'},{date:'2026-12-02',state:'closed'}]};
describe('bounded public day summaries',()=>{
 it('rejects invalid scope and more than 31 days before RPC access',async()=>{
  const rpc=vi.fn();
  for(const q of [{...query,locationId:null},{...query,dateTo:'2027-01-01'},{...query,now:'forged'},{...query,dateFrom:'2026-02-30'}])await expect(getAvailabilityDays({rpc} as never,q as never)).rejects.toThrow();
  expect(rpc).not.toHaveBeenCalled();
 });
 it('accepts a calendar month and returns the complete minimal projection',async()=>{
  const signal=new AbortController().signal;const abortSignal=vi.fn().mockResolvedValue({data,error:null});const rpc=vi.fn(()=>({abortSignal}));
  expect(await getAvailabilityDays({rpc} as never,query,signal)).toEqual(data);
  expect(rpc).toHaveBeenCalledWith('get_availability_days',{filters:{...query,staffId:null}});expect(abortSignal).toHaveBeenCalledWith(signal);
 });
 it('distinguishes a missing RPC from transport failures and rate limits',async()=>{
  for(const [error,code] of [[{code:'PGRST202',message:'missing'},'NOT_INSTALLED'],[{code:'XX000',message:'private detail'},'UNAVAILABLE'],[{message:'RATE_LIMITED'},'RATE_LIMITED']] as const){
   await expect(getAvailabilityDays({rpc:()=>Promise.resolve({data:null,error})} as never,query)).rejects.toMatchObject({name:'AvailabilityDaysError',code});
  }
  await expect(getAvailabilityDays({rpc:()=>Promise.reject(Error('offline'))} as never,query)).rejects.toBeInstanceOf(AvailabilityDaysError);
 });
 it('fails unknown on missing, duplicate, reordered, foreign, or private response fields',async()=>{
  for(const invalid of [{...data,days:data.days.slice(0,1)},{...data,days:[data.days[0],data.days[0]]},{...data,days:[...data.days].reverse()},{...data,days:[{date:'2026-12-03',state:'available'},data.days[1]]},{...data,bookings:[]},{...data,days:[{...data.days[0],staffId:'private'},data.days[1]]}]){
   await expect(getAvailabilityDays({rpc:()=>Promise.resolve({data:invalid,error:null})} as never,query)).rejects.toMatchObject({code:'UNAVAILABLE'});
  }
 });
 it('returns null for unavailable public scope without fabricating day states',async()=>{
  expect(await getAvailabilityDays({rpc:()=>Promise.resolve({data:null,error:null})} as never,query)).toBeNull();
 });
});
