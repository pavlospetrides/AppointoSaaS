import type { SupabaseClient } from '@supabase/supabase-js';
import { businessSlugSchema,catalogueQuerySchema,publicBusinessSchema,publicCategorySchema } from '@rantelio/contracts';
import type { Database,CatalogueQuery } from '@rantelio/contracts';

export async function listPublicBusinesses(client:SupabaseClient<Database>,query:CatalogueQuery={},signal?:AbortSignal){
  const q=catalogueQuerySchema.parse(query);
  let request=client.rpc('list_public_businesses',{search_text:q.search,city_filter:q.city,category_filter:q.category,page_limit:q.limit,page_offset:q.offset});
  if(signal)request=request.abortSignal(signal);
  const result=await request;if(result.error)throw new Error('CATALOGUE_UNAVAILABLE');
  return publicBusinessSchema.array().parse(result.data);
}
export async function getPublicBusiness(client:SupabaseClient<Database>,slug:string,signal?:AbortSignal){
  businessSlugSchema.parse(slug);
  let request=client.rpc('get_public_business',{business_slug:slug});if(signal)request=request.abortSignal(signal);
  const result=await request;if(result.error)throw new Error('CATALOGUE_UNAVAILABLE');
  return result.data===null?null:publicBusinessSchema.parse(result.data);
}
export async function listPublicCategories(client:SupabaseClient<Database>,signal?:AbortSignal){
  let request=client.rpc('list_public_categories');if(signal)request=request.abortSignal(signal);
  const result=await request;if(result.error)throw new Error('CATALOGUE_UNAVAILABLE');
  return publicCategorySchema.array().parse(result.data);
}
