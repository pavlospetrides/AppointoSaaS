import { it,expect } from 'vitest';
import { availabilityQuerySchema,availabilityPageSchema } from './availability';
const query={dateFrom:'2026-12-07',dateTo:'2026-12-07',maxPriceCents:1500};
it('rejects invalid dates, reversed/oversized ranges, fractional prices, unknown authority and bad times',()=>{
 for(const extra of [{dateFrom:'2026-02-30'},{dateTo:'2026-12-06'},{dateTo:'2026-12-14'},{maxPriceCents:15.5},{now:'2026-01-01'},{timeFrom:'24:00'},{timeFrom:'18:00',timeTo:'09:00'},{limit:51},{staffId:'forged'},{cursor:'x'.repeat(2049)}]) expect(availabilityQuerySchema.safeParse({...query,...extra}).success).toBe(false);
});
it('keeps strict integer service budget and nullable any-staff selection',()=>{
 expect(availabilityQuerySchema.parse({...query,staffId:null})).toMatchObject({maxPriceCents:1500,staffId:null,limit:20,sort:'earliest'});
});
it('rejects private data and malformed slot responses',()=>{
 expect(availabilityPageSchema.safeParse({offers:[],nextCursor:null,reason:'private'}).success).toBe(false);
 expect(availabilityPageSchema.safeParse({offers:[{priceCents:1500}],nextCursor:null}).success).toBe(false);
});
