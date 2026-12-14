import type {OwnerBusiness,OperationalWorkspace} from '@rantelio/contracts';
// Presentation progress only; publication/eligibility remains server-authoritative.
export function onboardingStep(b:OwnerBusiness,w:OperationalWorkspace):number{
 if(!b.name.trim()||b.slug.startsWith('pending-')||b.description.trim().length<20||b.publicContact.phone.length<6)return 1;
 if(!b.location)return 2;
 if(!w.services.some(s=>s.active&&w.serviceLocations.some(a=>a.service_id===s.id)))return 3;
 if(!w.staff.some(s=>s.active&&w.staffLocations.some(a=>a.staff_id===s.id)&&w.staffServices.some(a=>a.staff_id===s.id)))return 4;
 if(!w.locationHours.length||!w.staffHours.length)return 5;
 if(!w.settings)return 6;
 return 7;
}
