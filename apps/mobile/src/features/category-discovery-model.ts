import {marketplaceQuerySchema,type MarketplaceQuery} from '@rantelio/contracts';
import {findProviderResults,type Category} from '@rantelio/preview';
export function categoryEntryQuery(discovery:unknown,entry:unknown){
 if(typeof discovery!=='string'||typeof entry!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry))throw Error('INVALID_CATEGORY_ENTRY');
 const query=marketplaceQuerySchema.parse(JSON.parse(discovery));
 if(query.category!==entry)throw Error('INVALID_CATEGORY_ENTRY');
 return query;
}
export function categoryDiscoveryHref(query:MarketplaceQuery,slug:string,synthetic=false){
 const validated=marketplaceQuerySchema.parse({...query,category:slug,cursor:null});
 return `/explore?discovery=${encodeURIComponent(JSON.stringify(validated))}&categoryEntry=${encodeURIComponent(slug)}${synthetic?'&preview=synthetic':''}`;
}
export function clearCategoryQuery(query:MarketplaceQuery){return marketplaceQuerySchema.parse({...query,category:'',cursor:null});}
export function syntheticCategoryResults(query:MarketplaceQuery){
 if(!['hair','fitness','learning','pets'].includes(query.category??''))return [];
 return findProviderResults({category:query.category as Category,city:(query.city||query.district)?.toLowerCase(),query:query.search,...(query.maxPriceCents!=null?{maxPriceCents:query.maxPriceCents}:{})});
}
