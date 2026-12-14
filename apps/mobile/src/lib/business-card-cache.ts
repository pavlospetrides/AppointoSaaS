import type {BusinessSetupPreferences,OwnerBusiness} from '@rantelio/contracts';
export type CachedBusinessCard={actor:string;business:OwnerBusiness;preferences:BusinessSetupPreferences;logo?:string;at:number};
const cards=new Map<string,CachedBusinessCard>();
export function clearBusinessCardCache(){cards.clear();}
export function getCachedBusinessCard(actor:string,business:string){const value=cards.get(`${actor}:${business}`);return value&&Date.now()-value.at<60000?value:null;}
export function cacheBusinessCard(value:CachedBusinessCard){
 for(const [key,entry]of cards)if(entry.actor!==value.actor||Date.now()-entry.at>=60000)cards.delete(key);
 if(cards.size>=8)cards.delete(cards.keys().next().value!);
 cards.set(`${value.actor}:${value.business.id}`,value);
}
export function forgetBusinessCard(actor:string,business:string){cards.delete(`${actor}:${business}`);}
