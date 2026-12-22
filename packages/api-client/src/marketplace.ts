import type {SupabaseClient} from '@supabase/supabase-js';
import type {Database,MarketplaceQuery,MarketplaceResult} from '@rantelio/contracts';
import {marketplaceQuerySchema,marketplacePageSchema,marketplaceProfileSchema,publicCategorySchema} from '@rantelio/contracts';
export async function listMarketplaceCategories(client:SupabaseClient<Database>,signal?:AbortSignal){
 let request=client.rpc('list_marketplace_categories');if(signal)request=request.abortSignal(signal);
 const {data,error}=await request;if(error)throw Error(error.message==='RATE_LIMITED'?'RATE_LIMITED':'MARKETPLACE_UNAVAILABLE');return publicCategorySchema.array().parse(data);
}
export async function searchMarketplace(client:SupabaseClient<Database>,input:MarketplaceQuery,signal?:AbortSignal){
 const filters=marketplaceQuerySchema.parse(input);
 let request=client.rpc('search_marketplace',{filters});if(signal)request=request.abortSignal(signal);
 const {data,error}=await request;if(error)throw Error(error.message==='RATE_LIMITED'?'RATE_LIMITED':'MARKETPLACE_UNAVAILABLE');return marketplacePageSchema.parse(data);
}
export async function getMarketplaceProfile(client:SupabaseClient<Database>,slug:string,signal?:AbortSignal){
 let request=client.rpc('get_marketplace_profile',{business_slug:slug});if(signal)request=request.abortSignal(signal);
 const {data,error}=await request;if(error)throw Error(error.message==='RATE_LIMITED'?'RATE_LIMITED':'MARKETPLACE_UNAVAILABLE');return data===null?null:marketplaceProfileSchema.parse(data);
}
export function marketplaceBookingPath(result:MarketplaceResult,mobile=false,discovery=''){
 const o=result.offer;const q=new URLSearchParams({locationId:result.location.id,serviceId:result.service.id});
 if(o){q.set('staffId',o.staffId);q.set('date',o.localStart.slice(0,10));q.set('startsAt',o.startsAt);}
 if(discovery)q.set('discovery',discovery);
 return `${mobile?'/booking/':'/book/'}${result.business.slug}${mobile?'/service':''}?${q}`;
}
/** Narrow today's section without discarding any explicit search constraint. */
export function marketplaceTodayQuery(input:MarketplaceQuery,today:string):MarketplaceQuery|null{
 const q=marketplaceQuerySchema.parse(input);
 if(q.dateFrom&&q.dateTo&&(today<q.dateFrom||today>q.dateTo))return null;
 return marketplaceQuerySchema.parse({...q,dateFrom:today,dateTo:today,cursor:null,limit:4,sort:q.sort==='relevance'?'earliest':q.sort});
}

/** Region selectors search the district; typed municipalities retain exact city semantics. */
export function discoveryArea(value:string):{city:string;district:string}{
 const area=value.trim();
 const district=['Limassol','Nicosia','Larnaca','Paphos','Famagusta','Kyrenia'].find(name=>name.toLowerCase()===area.toLowerCase());
 return district?{city:'',district}:{city:area,district:''};
}
