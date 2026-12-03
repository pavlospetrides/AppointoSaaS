import {describe,it,expect} from 'vitest';
import {marketplaceQuerySchema} from './marketplace';
describe('marketplace constraints',()=>{
 it('accepts combined exact filters and integer cents',()=>{expect(marketplaceQuerySchema.parse({search:'κούρεμα',service:'haircut',city:'Lemesos',maxPriceCents:1500,dateFrom:'2026-12-04',dateTo:'2026-12-10',timeFrom:'17:00',timeTo:'19:00'}).maxPriceCents).toBe(1500);});
 it('accepts distance only with paired valid origin coordinates',()=>{expect(marketplaceQuerySchema.parse({sort:'distance',originLatitude:34.67,originLongitude:33.04}).sort).toBe('distance');});
 it.each([{dateFrom:'2026-12-04',dateTo:'2026-12-11'},{dateFrom:'2026-12-04'},{maxPriceCents:15.5},{sort:'distance'},{timeFrom:'18:00',timeTo:'17:00'},{unknown:true},{originLatitude:34},{originLatitude:91,originLongitude:33},{limit:25}])('rejects invalid or unsupported constraints %j',q=>{expect(marketplaceQuerySchema.safeParse(q).success).toBe(false);});
});
