import {privacyAcceptedSchema,privacyDeletionSchema} from '@rantelio/contracts';
export async function executeReviewedDeletion(prepare:()=>Promise<unknown>,remove:(target:string,soft:boolean)=>Promise<void>,finish:(requestId:string,executionId:string)=>Promise<unknown>){
 const value=await prepare();const done=privacyAcceptedSchema.safeParse(value);if(done.success&&done.data.state==='completed')return done.data;
 const execution=privacyDeletionSchema.parse(value);
 await remove(execution.targetUserId,true);
 const result=privacyAcceptedSchema.parse(await finish(execution.requestId,execution.executionId));if(result.state!=='completed')throw Error('PRIVACY_UNAVAILABLE');return result;
}
