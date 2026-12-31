import type {BusinessDraft,OwnerBusiness} from '@rantelio/contracts';
import {prepareProfile} from '@rantelio/domain';
import {draftFromBusiness} from './form';

export function onboardingProfileFromForm(form:FormData,step:number,businessId:string,business:OwnerBusiness|undefined,locale:'en'|'el'):BusinessDraft{
 const text=(key:string)=>String(form.get(key)??'').trim();
 const prior=business?draftFromBusiness(business):null;
 const profile=step===1?{name:text('name'),slug:text('slug')||prior?.slug||'pending-new',description:text('description'),categoryId:text('categoryId'),phone:text('phone'),email:text('email'),website:text('website'),location:prior?.location??null}:{...prior!,location:{address:text('address'),city:text('city'),district:text('district'),latitude:text('latitude')?Number(text('latitude')):null,longitude:text('longitude')?Number(text('longitude')):null,timezone:'Europe/Nicosia' as const}};
 return prepareProfile(profile,businessId,locale);
}
