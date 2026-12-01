import { it,expect } from 'vitest';
import { listPublicBusinesses,getPublicBusiness } from './catalogue';
it('fails closed on network errors without returning fixtures',async()=>{
  const client={rpc:()=>Promise.resolve({data:null,error:{message:'unavailable'}})};
  await expect(listPublicBusinesses(client as never,{})).rejects.toThrow();
});
it('rejects invalid filters and slugs before calling a backend',async()=>{
  const client={rpc:()=>{throw new Error('Backend must not run');}};
  await expect(listPublicBusinesses(client as never,{limit:101})).rejects.toThrow();
  await expect(getPublicBusiness(client as never,'../secret')).rejects.toThrow();
});
