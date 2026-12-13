import type {PublicBusiness} from '@rantelio/contracts';
import {profileBookingPath,profileServicePath,profileReturnPath,eligibleProfileServices,validatedDiscovery} from './features/profile-model';

const location='40000000-0000-4000-8000-000000000001';
const service='50000000-0000-4000-8000-000000000001';
const business={slug:'real-profile',services:[{id:service,priceCents:1500,durationMinutes:30,locationIds:[location],staffIds:['60000000-0000-4000-8000-000000000001']},{id:'empty',priceCents:100,durationMinutes:20,locationIds:[],staffIds:[]}]} as PublicBusiness;
it('prices and booking actions use only publicly eligible configured services',()=>{
  expect(eligibleProfileServices(business)).toHaveLength(1);
  expect(profileBookingPath({...business,services:[]})).toBeNull();
  expect(profileBookingPath(business,{serviceId:'empty'})).toBeNull();
});
it('retains the selected service, eligible location and validated discovery context',()=>{
  const discovery=JSON.stringify({city:'Limassol',category:'hair'});
  const path=profileBookingPath(business,{serviceId:service,locationId:location,discovery});
  const url=new URL(path!,'https://rantelio.test');
  expect(url.pathname).toBe('/booking/real-profile/service');
  expect(url.searchParams.get('serviceId')).toBe(service);
  expect(url.searchParams.get('locationId')).toBe(location);
  expect(JSON.parse(url.searchParams.get('discovery')!)).toMatchObject({city:'Limassol',category:'hair'});
});
it('does not replace a foreign service or explicitly ineligible location',()=>{
  expect(profileBookingPath(business,{serviceId:'another-business-service'})).toBeNull();
  expect(profileBookingPath(business,{serviceId:service,locationId:'another-branch'})).toBeNull();
});
it('does not propagate malformed discovery filters',()=>{
  expect(validatedDiscovery('{broken')).toBeNull();
  expect(validatedDiscovery(JSON.stringify({category:'hair',unexpected:true}))).toBeNull();
  expect(profileBookingPath(business,{discovery:'{broken'})).toBeNull();
});
it('opens details only for a service actually returned for this business',()=>{
  expect(profileServicePath(business,{serviceId:service})).toContain(`/business/real-profile/service?serviceId=${service}`);
  expect(profileServicePath(business,{serviceId:'not-returned'})).toBeNull();
});

it('preserves an explicitly selected second branch when closing details or signing in to favorite',()=>{
 const second='40000000-0000-4000-8000-000000000002';
 const b={...business,services:business.services.map(s=>({...s,locationIds:[location,second]}))};
 expect(new URL(profileReturnPath(b,{locationId:second,discovery:JSON.stringify({city:'Limassol'})}),'https://example.test').searchParams.get('locationId')).toBe(second);
 expect(profileReturnPath(b,{locationId:'foreign'})).not.toContain('foreign');
});
