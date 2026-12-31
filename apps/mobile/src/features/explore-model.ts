import {discoveryArea} from '@rantelio/api-client';
import {marketplaceQuerySchema,type MarketplaceQuery,type PlatformCategory} from '@rantelio/contracts';

export type ExploreQuery=ReturnType<typeof marketplaceQuerySchema.parse>;
export type EntryParams={discovery?:unknown;query?:unknown;category?:unknown;categoryEntry?:unknown};
export function parseExploreEntry(params:EntryParams,city:string,categories:readonly PlatformCategory[]):ExploreQuery{
 for(const value of Object.values(params))if(value!==undefined&&typeof value!=='string')throw Error('INVALID_DISCOVERY');
 const q=marketplaceQuerySchema.parse(params.discovery!==undefined?JSON.parse(params.discovery as string):{search:params.query??'',category:params.category??'',...discoveryArea(city)});
 if(params.categoryEntry!==undefined&&q.category!==params.categoryEntry)throw Error('INVALID_CATEGORY');
 if(params.category!==undefined&&params.discovery!==undefined&&q.category!==params.category)throw Error('INVALID_CATEGORY');
 if(q.category&&!categories.some(c=>c.slug===q.category))throw Error('INVALID_CATEGORY');
 return {...q,cursor:null};
}
export function applyExplorePatch(query:MarketplaceQuery,patch:MarketplaceQuery):ExploreQuery{return marketplaceQuerySchema.parse({...query,...patch,cursor:null});}
export function shiftExploreDate(date:string,days:number){const d=new Date(`${date}T12:00:00Z`);d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
export function datePreset(preset:'any'|'today'|'tomorrow'|'week',today:string){
 const from=preset==='any'?null:preset==='tomorrow'?shiftExploreDate(today,1):today;
 const untilSunday=(7-new Date(`${today}T12:00:00Z`).getUTCDay())%7;
 return {dateFrom:from,dateTo:preset==='week'?shiftExploreDate(today,untilSunday):from};
}
export function priceCents(value:string){
 const normalized=value.trim().replace(',','.');if(!normalized)return null;
 if(!/^\d{1,7}(?:\.\d{1,2})?$/.test(normalized))throw Error('INVALID_PRICE');
 const [whole,decimal='']=normalized.split('.');const cents=Number(whole)*100+Number(decimal.padEnd(2,'0'));
 if(cents>100000000)throw Error('INVALID_PRICE');return cents;
}
export function filterCount(q:ExploreQuery){return Number(!!q.city&&!!q.district)+Number(!!q.service)+Number(!!q.category)+Number(q.maxPriceCents!==null)+Number(q.dateFrom!==null)+Number(q.timeFrom!=='00:00'||q.timeTo!=='24:00')+Number(q.availableOnly)+Number(q.sort!=='relevance');}
const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().trim();
export function categorySuggestions(categories:readonly PlatformCategory[],text:string){const term=normalize(text);return term.length<2?[]:categories.filter(c=>[c.name.en,c.name.el,c.slug].some(v=>normalize(v).includes(term))).slice(0,5);}
