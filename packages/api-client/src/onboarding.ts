import type {SupabaseClient} from '@supabase/supabase-js';
import {onboardingOperationSchema,onboardingResultSchema,onboardingSnapshotSchema} from '@rantelio/contracts';
import type {Database,OnboardingOperation} from '@rantelio/contracts';
export class OnboardingRpcError extends Error{
 override name='OnboardingRpcError';
 readonly definitive:boolean;
 constructor(readonly reason:string,readonly code:string,readonly details:string,readonly hint:string){
  super(code.startsWith('22')||code.startsWith('23')?'ONBOARDING_VALIDATION':code==='42501'?'ONBOARDING_FORBIDDEN':'ONBOARDING_SAVE_FAILED');
  this.definitive=code.startsWith('22')||code.startsWith('23')||code==='42501';
 }
}
const rpcFailure=(error:{message:string;code?:string;details?:string;hint?:string})=>new OnboardingRpcError(error.message,error.code??'',error.details??'',error.hint??'');
async function boundedRpc<T>(request:(signal:AbortSignal)=>PromiseLike<T>):Promise<T>{
 const controller=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
 try{return await Promise.race([Promise.resolve(request(controller.signal)),new Promise<never>((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new OnboardingRpcError('REQUEST_TIMEOUT','','','The server response timed out. Recover the pending save to verify whether it committed.'));},30000);})]);}finally{clearTimeout(timer);}
}
export async function loadOnboarding(client:SupabaseClient<Database>,businessId:string){
 const results=await boundedRpc(signal=>Promise.all([client.rpc('get_owner_business',{business:businessId}).abortSignal(signal),client.rpc('get_operational_workspace',{business:businessId}).abortSignal(signal),client.rpc('get_onboarding_readiness',{business:businessId}).abortSignal(signal)]));
 const failure=results.find(r=>r.error)?.error;if(failure)throw rpcFailure(failure);
 return onboardingSnapshotSchema.parse({business:results[0]!.data,workspace:results[1]!.data,readiness:results[2]!.data});
}
export async function saveOnboardingOperation(client:SupabaseClient<Database>,input:OnboardingOperation){
 const command=onboardingOperationSchema.parse(input);
 const {data,error}=await boundedRpc(signal=>(command.action==='schedules'?client.rpc('save_onboarding_schedules',{business:command.businessId,expected_actor:command.expectedActorId,request_id:command.requestId,definition:command.definition.targets}):client.rpc('save_onboarding_operation',{business:command.businessId,expected_actor:command.expectedActorId,request_id:command.requestId,operation:command.action,entity_id:command.id!,definition:command.definition})).abortSignal(signal));
 if(error)throw rpcFailure(error);
 return onboardingResultSchema.parse(data);
}
