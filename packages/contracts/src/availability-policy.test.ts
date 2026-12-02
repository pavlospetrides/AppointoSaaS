import { it,expect } from 'vitest';
import { availabilityQuerySchema } from './availability';
it('accepts a distant seven-day window without device-derived horizon limits',()=>{
 const query=availabilityQuerySchema.parse({dateFrom:'2027-11-25',dateTo:'2027-12-01'});
 expect(query.dateFrom).toBe('2027-11-25');expect(query.dateTo).toBe('2027-12-01');expect(query.limit).toBe(20);
 expect(availabilityQuerySchema.safeParse({dateFrom:'2027-11-25',dateTo:'2027-12-02'}).success).toBe(false);
});
