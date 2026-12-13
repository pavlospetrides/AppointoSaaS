import {businessSlugSchema,marketplaceQuerySchema} from '@rantelio/contracts';
import type {PublicBusiness} from '@rantelio/contracts';

export function validatedDiscovery(value:string):string|null{
  try{return JSON.stringify(marketplaceQuerySchema.parse(JSON.parse(value)));}catch{return null;}
}
export function eligibleProfileServices(business:Pick<PublicBusiness,'services'>){
  // Public projection already enforces publication/active inventory boundaries.
  return business.services.filter(service=>service.locationIds.length>0&&service.staffIds.length>0);
}
type Selection={serviceId?:string;locationId?:string;discovery?:string;synthetic?:boolean};
function context(business:Pick<PublicBusiness,'slug'|'services'>,selection:Selection,booking:boolean){
  if(!businessSlugSchema.safeParse(business.slug).success)return null;
  const discovery=selection.discovery===undefined?undefined:validatedDiscovery(selection.discovery);
  if(discovery===null)return null;
  const services=booking?eligibleProfileServices(business):business.services;
  const selected=selection.serviceId?services.find(s=>s.id===selection.serviceId):undefined;
  if(selection.serviceId&&!selected||booking&&!services.length)return null;
  if(selection.locationId&&!(selected?[selected]:services).some(s=>s.locationIds.includes(selection.locationId!)))return null;
  const query=new URLSearchParams();
  if(selection.serviceId)query.set('serviceId',selection.serviceId);
  const location=selection.locationId??selected?.locationIds[0];
  if(location)query.set('locationId',location);
  if(discovery)query.set('discovery',discovery);
  if(selection.synthetic)query.set('preview','synthetic');
  return query.toString();
}
export function profileBookingPath(business:Pick<PublicBusiness,'slug'|'services'>,selection:Selection={}){
  const query=context(business,selection,true);
  return query===null?null:`/booking/${business.slug}/service${query?`?${query}`:''}`;
}
export function profileServicePath(business:Pick<PublicBusiness,'slug'|'services'>,selection:Selection&{serviceId:string}){
  const query=context(business,selection,false);
  return query===null?null:`/business/${business.slug}/service?${query}`;
}

export function profileReturnPath(business:Pick<PublicBusiness,'slug'>&{services?:PublicBusiness['services']},selection:Selection={}){
 const query=new URLSearchParams();
 if(selection.locationId&&(business.services?business.services.some(s=>s.locationIds.includes(selection.locationId!)):/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(selection.locationId)))query.set('locationId',selection.locationId);
 if(selection.discovery&&validatedDiscovery(selection.discovery))query.set('discovery',validatedDiscovery(selection.discovery)!);
 if(selection.synthetic)query.set('preview','synthetic');
 return `/business/${business.slug}${query.size?`?${query}`:''}`;
}
