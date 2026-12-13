import type {SupabaseClient} from '@supabase/supabase-js';
import {platformCategorySchema,type Database} from '@rantelio/contracts';

export async function listPlatformCategories(client:SupabaseClient<Database>,signal?:AbortSignal){
 let request=client.rpc('list_platform_categories');if(signal)request=request.abortSignal(signal);
 const result=await request;if(result.error)throw new Error('CATALOGUE_UNAVAILABLE');
 return platformCategorySchema.array().parse(result.data);
}
