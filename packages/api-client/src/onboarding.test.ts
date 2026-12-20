import {describe,it,expect,vi} from 'vitest';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Database} from '@rantelio/contracts';
import {saveOnboardingOperation} from './onboarding';
describe('onboarding RPC errors',()=>{
 it('retains the database reason, target and remedy after a rejected atomic save',async()=>{
  const client={rpc:()=>({abortSignal:async()=>({data:null,error:{code:'22023',message:'OUTSIDE_OPENING_HOURS',details:'Giorgos: Monday 09:00–19:00; business 09:00–17:00',hint:'Ask the owner to approve extended hours.'}})})} as unknown as SupabaseClient<Database>;
  await expect(saveOnboardingOperation(client,{businessId:'30000000-0000-4000-8000-000000000099',expectedActorId:'10000000-0000-4000-8000-000000000003',requestId:'90000000-0000-4000-8000-000000000001',action:'schedules',id:null,definition:{targets:[{locationId:'40000000-0000-4000-8000-000000000099',staffId:null,intervals:[]}]}})).rejects.toMatchObject({name:'OnboardingRpcError',reason:'OUTSIDE_OPENING_HOURS',details:'Giorgos: Monday 09:00–19:00; business 09:00–17:00',hint:'Ask the owner to approve extended hours.',definitive:true});
 });
 it('releases a stalled RPC as an uncertain timeout without declaring a failed transaction',async()=>{
  vi.useFakeTimers();let aborted=false;
  const client={rpc:()=>({abortSignal:(signal:AbortSignal)=>new Promise(()=>signal.addEventListener('abort',()=>{aborted=true;}))})} as unknown as SupabaseClient<Database>;
  const task=saveOnboardingOperation(client,{businessId:'30000000-0000-4000-8000-000000000099',expectedActorId:'10000000-0000-4000-8000-000000000003',requestId:'90000000-0000-4000-8000-000000000001',action:'schedules',id:null,definition:{targets:[{locationId:'40000000-0000-4000-8000-000000000099',staffId:null,intervals:[]}]}});
  const result=expect(task).rejects.toMatchObject({reason:'REQUEST_TIMEOUT',definitive:false});
  try{await vi.advanceTimersByTimeAsync(30000);await result;expect(aborted).toBe(true);}finally{vi.useRealTimers();}
 });
});
