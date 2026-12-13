import {it,expect} from 'vitest';
import {availabilityDaysQuerySchema,availabilityDaysSchema} from './availability-days';
const scope={businessId:'30000000-0000-4000-8000-000000000001',locationId:'40000000-0000-4000-8000-000000000001',serviceId:'50000000-0000-4000-8000-000000000001'};
it('allows exactly 31 dates, valid leap days and nullable any-professional scope',()=>{
 expect(availabilityDaysQuerySchema.parse({...scope,dateFrom:'2028-01-01',dateTo:'2028-01-31'}).staffId).toBeNull();
 expect(availabilityDaysQuerySchema.safeParse({...scope,dateFrom:'2028-02-01',dateTo:'2028-02-29'}).success).toBe(true);
 expect(availabilityDaysQuerySchema.safeParse({...scope,dateFrom:'2027-02-01',dateTo:'2027-02-29'}).success).toBe(false);
 expect(availabilityDaysQuerySchema.safeParse({...scope,dateFrom:'2028-01-01',dateTo:'2028-02-01'}).success).toBe(false);
});
it('exposes only the five truthful states and minimal public fields',()=>{
 const summary={serverNow:'2028-01-01T10:00:00Z',timezone:'Europe/Nicosia',days:['available','fully_booked','closed','unavailable','unknown'].map((state,i)=>({date:`2028-01-0${i+1}`,state}))};
 expect(availabilityDaysSchema.safeParse(summary).success).toBe(true);
 expect(availabilityDaysSchema.safeParse({...summary,staffTimeOff:[]}).success).toBe(false);
 expect(availabilityDaysSchema.safeParse({...summary,days:[{date:'2028-01-01',state:'closed',reason:'PRIVATE'}]}).success).toBe(false);
});
