import type {OwnerBusiness,OperationalWorkspace} from '@rantelio/contracts';
// Presentation progress only; publication/eligibility remains server-authoritative.
export function onboardingStep(b:OwnerBusiness,w:OperationalWorkspace):number{
 if(!b.name.trim()||b.slug.startsWith('pending-')||b.description.trim().length<20||b.publicContact.phone.length<6)return 1;
 if(!b.location)return 2;
 if(!w.services.some(s=>s.active&&w.serviceLocations.some(a=>a.service_id===s.id)))return 3;
 if(!w.staff.some(s=>s.active&&w.staffLocations.some(a=>a.staff_id===s.id)&&w.staffServices.some(a=>a.staff_id===s.id)))return 4;
 const locations=w.locations.filter(l=>l.active);
 if(!w.locationHours.length||!w.staffHours.length||locations.some(l=>!w.locationHours.some(h=>h.location_id===l.id))||w.staff.filter(s=>s.active).some(s=>{
  const assigned=w.staffLocations.filter(a=>a.staff_id===s.id&&locations.some(l=>l.id===a.location_id));
  return !assigned.length||assigned.some(a=>!w.staffHours.some(h=>h.staff_id===s.id&&h.location_id===a.location_id));
 }))return 5;
 if(!w.settings)return 6;
 return 7;
}
