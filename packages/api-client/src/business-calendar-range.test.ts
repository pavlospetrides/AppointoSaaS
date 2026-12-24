import {expect,it,vi} from 'vitest';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Database,BusinessCalendarPage} from '@rantelio/contracts';
import {getBusinessCalendar} from './business-calendar';
import {getBusinessCalendarRange} from './business-calendar-range';
vi.mock('./business-calendar',()=>({getBusinessCalendar:vi.fn()}));
const id='30000000-0000-4000-8000-000000000099';
it('loads every month week/page under the same tenant and deduplicates boundary appointments',async()=>{
 const calls:{dateFrom:string;dateTo:string;offset?:number;businessId:string;expectedActorId:string}[]=[];
 vi.mocked(getBusinessCalendar).mockImplementation(async(_client,q)=>{calls.push(q);return {appointments:[{id,startsAt:'2026-12-01T10:00:00Z'}],nextOffset:q.offset===0?100:null} as BusinessCalendarPage;});
 const result=await getBusinessCalendarRange({} as SupabaseClient<Database>,{businessId:id,expectedActorId:id,dateFrom:'2026-12-01',dateTo:'2026-12-31'});
 expect(result).toHaveLength(1);expect(calls).toHaveLength(10);expect(calls.every(q=>q.businessId===id&&q.expectedActorId===id&&(Date.parse(q.dateTo)-Date.parse(q.dateFrom))/86400000<=6)).toBe(true);expect(calls.at(-1)?.dateTo).toBe('2026-12-31');
});
it('refuses nonadvancing backend pagination instead of running an unbounded loop',async()=>{
 vi.mocked(getBusinessCalendar).mockResolvedValue({appointments:[],nextOffset:0} as unknown as BusinessCalendarPage);
 await expect(getBusinessCalendarRange({} as SupabaseClient<Database>,{businessId:id,expectedActorId:id,dateFrom:'2026-12-01',dateTo:'2026-12-01'})).rejects.toThrow('INVALID_PAGINATION');
});
