import { businessDraftSchema } from '@rantelio/contracts';
import type { BusinessDraft } from '@rantelio/contracts';

export function profileFromForm(form:FormData,requireLocation=false):BusinessDraft {
  const text=(key:string)=>String(form.get(key)??'').trim();
  const coordinate=(key:string)=>text(key)==='' ? null:Number(text(key));
  const location=['address','city','district','latitude','longitude'].some(key=>text(key)!=='') ? {
    address:text('address'),city:text('city'),district:text('district'),latitude:coordinate('latitude'),longitude:coordinate('longitude'),timezone:'Europe/Nicosia' as const,
  }:null;
  if(requireLocation&&!location)throw new Error('An existing business location cannot be cleared');
  return businessDraftSchema.parse({name:text('name'),slug:text('slug'),description:text('description'),categoryId:text('categoryId'),phone:text('phone'),email:text('email'),website:text('website'),location});
}
export function publicationProgress(business:{name:string;slug:string;description:string;publicContact:{phone:string};location:object|null}):number {
  return [Boolean(business.name.trim()),business.description.trim().length>=20,business.publicContact.phone.trim().length>=6,Boolean(business.location),!business.slug.startsWith('pending-')].filter(Boolean).length;
}
export function draftFromBusiness(business:{name:string;slug:string;description:string;categoryId:string;publicContact:{phone:string;email:string;website:string};location:BusinessDraft['location']}):BusinessDraft {
  const location=business.location;
  return {name:business.name,slug:business.slug,description:business.description,categoryId:business.categoryId,...business.publicContact,location:location ? {address:location.address,city:location.city,district:location.district,latitude:location.latitude,longitude:location.longitude,timezone:location.timezone}:null};
}
