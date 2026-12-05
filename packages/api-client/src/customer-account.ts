import type {SupabaseClient} from '@supabase/supabase-js';
import type {AccountCommand,Database} from '@rantelio/contracts';
import {z} from 'zod';
import {accountCommandSchema,accountProfileSchema,accountAcceptedSchema,favoritePageSchema,reviewEligibilitySchema,businessReviewPageSchema,accountRequestPageSchema,publicReviewPageSchema} from '@rantelio/contracts';
export const accountResults={favoriteStatus:z.object({saved:z.boolean()}).strict(),moderationReviews:businessReviewPageSchema,favorites:favoritePageSchema,favorite:accountAcceptedSchema,profile:accountProfileSchema,saveProfile:accountAcceptedSchema,reviewEligibility:reviewEligibilitySchema,review:accountAcceptedSchema,businessReviews:businessReviewPageSchema,respond:accountAcceptedSchema,report:accountAcceptedSchema,moderate:accountAcceptedSchema,requests:accountRequestPageSchema,request:accountAcceptedSchema};
export type AccountResult<O extends AccountCommand['operation']>=z.infer<(typeof accountResults)[O]>;
export type AccountTransport=<Q extends AccountCommand>(query:Q,signal?:AbortSignal)=>Promise<AccountResult<Q['operation']>>;
export async function customerAccount<Q extends AccountCommand>(client:SupabaseClient<Database>,query:Q,signal?:AbortSignal):Promise<AccountResult<Q['operation']>>{
 const payload=accountCommandSchema.parse(query);let request=client.rpc('customer_account',{payload});if(signal)request=request.abortSignal(signal);
 const result=await request;if(result.error)throw Error(result.error.message==='RATE_LIMITED'?'RATE_LIMITED':'ACCOUNT_UNAVAILABLE');
 return accountResults[payload.operation].parse(result.data) as AccountResult<Q['operation']>;
}
export async function publicReviews(client:SupabaseClient<Database>,businessId:string,offset=0,signal?:AbortSignal){
 z.uuid().parse(businessId);z.number().int().min(0).max(10000).parse(offset);
 let request=client.rpc('get_public_reviews',{business:businessId,page_limit:10,page_offset:offset});if(signal)request=request.abortSignal(signal);
 const result=await request;if(result.error)throw Error('REVIEWS_UNAVAILABLE');return result.data===null?null:publicReviewPageSchema.parse(result.data);
}
