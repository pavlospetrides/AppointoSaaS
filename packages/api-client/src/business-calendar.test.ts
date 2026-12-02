import {describe,it,expect,vi} from 'vitest';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Database} from '@rantelio/contracts';
import {businessCalendarRequest,getManagementRecovery} from './business-calendar';
const businessId='30000000-0000-4000-8000-000000000001',expectedActorId='10000000-0000-4000-8000-000000000001',id='70000000-0000-4000-8000-000000000001';
describe('business calendar transport',()=>{
 it('rejects invalid window before accessing backend',async()=>{
  const rpc=vi.fn();await expect(businessCalendarRequest({rpc} as unknown as SupabaseClient<Database>,{operation:'calendar',query:{businessId,expectedActorId,dateFrom:'2026-12-01',dateTo:'2026-12-08'}})).rejects.toMatchObject({code:'VALIDATION'});expect(rpc).not.toHaveBeenCalled();
 });
 it('forwards selected tenant and actor on durable execution',async()=>{
  const rpc=vi.fn().mockResolvedValue({data:{blockId:id}});await businessCalendarRequest({rpc} as unknown as SupabaseClient<Database>,{operation:'run',businessId,expectedActorId,id});expect(rpc).toHaveBeenCalledWith('run_management_intent',{business:businessId,expected_actor:expectedActorId,intent:id});
 });
 it('rejects malformed or overbroad recovery responses without returning raw data',async()=>{
  const rpc=vi.fn().mockResolvedValue({data:{state:'empty',token:null,recoveryId:null,intent:null,contactPhone:'unnecessary'}});await expect(getManagementRecovery({rpc} as unknown as SupabaseClient<Database>,businessId,expectedActorId)).rejects.toMatchObject({code:'TEMPORARY_FAILURE'});
 });
 it('maps reservation conflicts and sanitizes unexpected SQL failures',async()=>{
  for(const [message,code] of [['RESERVATION_CONFLICT','SLOT_TAKEN'],['database internal private detail','TEMPORARY_FAILURE']]){const rpc=vi.fn().mockResolvedValue({error:{message}});await expect(getManagementRecovery({rpc} as unknown as SupabaseClient<Database>,businessId,expectedActorId)).rejects.toMatchObject({code,message:code});}
 });
 it('binds management search to its required business when optional query business is omitted',async()=>{
  const rpc=vi.fn().mockResolvedValue({data:{offers:[],nextCursor:null}});await businessCalendarRequest({rpc} as unknown as SupabaseClient<Database>,{operation:'search',businessId,expectedActorId,query:{dateFrom:'2026-12-10',dateTo:'2026-12-10'}});
  expect(rpc.mock.calls[0]?.[1].filters.businessId).toBe(businessId);
 });
});
