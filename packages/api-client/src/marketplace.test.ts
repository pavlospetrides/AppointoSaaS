import {it,expect,vi} from 'vitest';
import {searchMarketplace,marketplaceBookingPath,marketplaceTodayQuery} from './marketplace';
it('validates discovery before invoking any backend',async()=>{
 const rpc=vi.fn();await expect(searchMarketplace({rpc} as never,{maxPriceCents:1.5})).rejects.toThrow();expect(rpc).not.toHaveBeenCalled();
});
it('passes exact combined constraints and cancellation to one bounded RPC',async()=>{
 const signal=new AbortController().signal;const abortSignal=vi.fn().mockResolvedValue({data:{results:[],state:'no_slots',nextCursor:null},error:null});const rpc=vi.fn(()=>({abortSignal}));
 const page=await searchMarketplace({rpc} as never,{search:'Kourema',city:'Lemeso',service:'haircut',maxPriceCents:1500,dateFrom:'2026-12-10',dateTo:'2026-12-10',timeFrom:'17:00',timeTo:'18:00'},signal);
 expect(rpc).toHaveBeenCalledWith('search_marketplace',{filters:expect.objectContaining({service:'haircut',maxPriceCents:1500,timeFrom:'17:00',limit:24,cursor:null})});expect(abortSignal).toHaveBeenCalledWith(signal);expect(page.state).toBe('no_slots');
});
it('never substitutes catalogue fixtures for a network failure',async()=>{
 await expect(searchMarketplace({rpc:()=>Promise.resolve({data:null,error:{message:'offline'}})} as never,{})).rejects.toThrow('MARKETPLACE_UNAVAILABLE');
});
it('rejects malformed or private search projections',async()=>{
 await expect(searchMarketplace({rpc:()=>Promise.resolve({data:{results:[],nextCursor:null,state:'results',customer:'private'},error:null})} as never,{})).rejects.toThrow();
});
it('booking links preserve exact offer identity and the independent discovery context',()=>{
 const r={business:{slug:'fictional-studio'},location:{id:'location'},service:{id:'service'},offer:{staffId:'staff',startsAt:'2026-12-10T10:00:00Z',localStart:'2026-12-10T12:00'}};
 for(const mobile of [false,true]){const path=marketplaceBookingPath(r as never,mobile,'{"maxPriceCents":1500}');const url=new URL(path,'https://example.invalid');expect(url.pathname).toBe(mobile?'/booking/fictional-studio/service':'/book/fictional-studio');expect(Object.fromEntries(url.searchParams)).toEqual({locationId:'location',serviceId:'service',staffId:'staff',date:'2026-12-10',startsAt:'2026-12-10T10:00:00Z',discovery:'{"maxPriceCents":1500}'});}
});
it('today preserves service, location, budget, time and distance constraints',()=>{
 const q={service:'haircut',category:'hair',city:'Limassol',district:'Limassol',maxPriceCents:1500,timeFrom:'17:00',timeTo:'19:00',sort:'distance' as const,originLatitude:34.67,originLongitude:33.04,dateFrom:'2026-12-03',dateTo:'2026-12-05'};
 expect(marketplaceTodayQuery(q,'2026-12-04')).toMatchObject({...q,dateFrom:'2026-12-04',dateTo:'2026-12-04',limit:4,cursor:null});
});
it('today never overrides an explicitly excluded date',()=>{
 expect(marketplaceTodayQuery({dateFrom:'2026-12-10',dateTo:'2026-12-10'},'2026-12-03')).toBeNull();
});
