export function businessEditorPath(business:string,section:string,platform:'native'|'web'){
 const sections:Record<string,string>={profile:'profile',location:'location',services:'services',staff:'team',schedules:'schedules',exceptions:'exceptions',settings:'settings',photos:'photos'};
 const selected=sections[section]??'profile';
 return platform==='native'?`/workspace/${business}/${selected==='team'?'team':`edit/${selected==='exceptions'?'schedules':selected}`}`:`/dashboard/${business}/${selected==='team'?'staff':selected==='location'?'profile':selected==='photos'?'photos':selected}`;
}
/** Return routes stay in the originating workspace; query/URL values cannot redirect externally. */
export function businessEditorReturn(business:string,value:unknown,platform:'native'|'web'){
 const fallback=platform==='native'?`/workspace/${business}/more`:`/dashboard/${business}`;
 const allowed=['/business-hub',fallback,`/workspace/${business}/team`,`/workspace/${business}/calendar`];
 return typeof value==='string'&&allowed.includes(value)?value:fallback;
}
export function bookingConfirmationDestination(origin:{kind:'customer'}|{kind:'business';businessId:string},platform:'native'|'web'){
 return origin.kind==='customer'?'/appointments':platform==='native'?`/workspace/${origin.businessId}/calendar`:`/dashboard/${origin.businessId}/calendar`;
}
/** A recorded outcome may be inspected repeatedly; completion belongs to its immutable identity. */
export function completionKey(actor:string,business:string,id:string,version:number){return `${actor}:${business}:${id}:${version}`;}
