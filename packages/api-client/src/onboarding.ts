import type {SupabaseClient} from '@supabase/supabase-js';
import {onboardingOperationSchema,onboardingResultSchema,onboardingSnapshotSchema} from '@rantelio/contracts';
import type {Database,OnboardingOperation} from '@rantelio/contracts';
export async function loadOnboarding(client:SupabaseClient<Database>,businessId:string){
 const results=await Promise.all([client.rpc('get_owner_business',{business:businessId}),client.rpc('get_operational_workspace',{business:businessId}),client.rpc('get_onboarding_readiness',{business:businessId})]);
 if(results.some(r=>r.error))throw Error('ONBOARDING_UNAVAILABLE');
 return onboardingSnapshotSchema.parse({business:results[0]!.data,workspace:results[1]!.data,readiness:results[2]!.data});
}
export async function saveOnboardingOperation(client:SupabaseClient<Database>,input:OnboardingOperation){
 const command=onboardingOperationSchema.parse(input);
 const {data,error}=command.action==='schedules'?await client.rpc('save_onboarding_schedules',{business:command.businessId,expected_actor:command.expectedActorId,request_id:command.requestId,definition:command.definition.targets}):await client.rpc('save_onboarding_operation',{business:command.businessId,expected_actor:command.expectedActorId,request_id:command.requestId,operation:command.action,entity_id:command.id!,definition:command.definition});
 if(error)throw Error(error.message==='RESERVATION_CONFLICT'?'RESERVATION_CONFLICT':error.message==='IDEMPOTENCY_CONFLICT'?'IDEMPOTENCY_CONFLICT':error.code?.startsWith('22')||error.code?.startsWith('23')?'ONBOARDING_VALIDATION':error.code==='42501'?'ONBOARDING_FORBIDDEN':'ONBOARDING_SAVE_FAILED');
 return onboardingResultSchema.parse(data);
}
