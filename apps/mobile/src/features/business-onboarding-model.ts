import {currentMediaOrigin,mediaDiscoveryEnabled} from '../lib/media-origin';
import type {BusinessDraft,OwnerBusiness,WeeklyInterval} from '@rantelio/contracts';
import {scheduleBatchSchema} from '@rantelio/contracts';

export type PendingOperation={actor:string;business:string;requestId:string;action:'service'|'staff'|'exception'|'settings'|'schedules';id:string|null;definition:Record<string,unknown>;continueTo?:6};
export function copyScheduleDays(intervals:WeeklyInterval[],source:number,targets:number[]):WeeklyInterval[]{
 const chosen=[...new Set(targets)].filter(day=>day>=0&&day<=6&&day!==source);
 return [...intervals.filter(i=>!chosen.includes(i.weekday)),...chosen.flatMap(weekday=>intervals.filter(i=>i.weekday===source).map(i=>({...i,weekday})))];
}
export function profileDraft(business:Pick<OwnerBusiness,'name'|'slug'|'description'|'categoryId'|'publicContact'|'location'>):BusinessDraft{
 return {name:business.name,slug:business.slug,description:business.description,categoryId:business.categoryId,...business.publicContact,location:business.location?{address:business.location.address,city:business.location.city,district:business.location.district,latitude:business.location.latitude,longitude:business.location.longitude,timezone:'Europe/Nicosia'}:null};
}
export function restorePendingOperation(raw:string|null,actor:string,business:string):PendingOperation|null{
 try{const p=JSON.parse(raw??'null');return p&&p.actor===actor&&p.business===business&&/^[a-f0-9-]{36}$/i.test(p.requestId)&&['service','staff','exception','settings','schedules'].includes(p.action)&&(p.id===null||typeof p.id==='string')&&p.definition&&typeof p.definition==='object'&&!Array.isArray(p.definition)&&(p.action!=='schedules'||scheduleBatchSchema.safeParse(p.definition.targets).success)?p:null;}catch{return null;}
}
export function businessWebUrl(path:string):string|null{
 if(path.startsWith('/api/business-media')&&mediaDiscoveryEnabled()&&!currentMediaOrigin())return null;
 try{const url=new URL(path.startsWith('/api/business-media')?(currentMediaOrigin()??process.env.EXPO_PUBLIC_SITE_URL??''):(process.env.EXPO_PUBLIC_SITE_URL??''));if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname)))return null;if(url.username||url.password||url.search||url.hash)return null;return `${url.origin}${path}`;}catch{return null;}
}
