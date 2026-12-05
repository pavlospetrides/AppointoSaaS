import {describe,it,expect} from 'vitest';
import {adminCommandSchema,insightsCommandSchema} from './admin-insights';
const actor='10000000-0000-4000-8000-000000000001';
describe('restricted administration contracts',()=>{
 it('requires explicit reason, reviewed state and correlation for sensitive actions',()=>{
  const q={operation:'businessAction',expectedActorId:actor,id:actor,action:'approve',expectedState:'pending',reason:'Reviewed required setup',requestId:actor};
  expect(adminCommandSchema.safeParse(q).success).toBe(true);
  for(const field of ['reason','expectedState','requestId'])expect(adminCommandSchema.safeParse({...q,[field]:undefined}).success).toBe(false);
  expect(adminCommandSchema.safeParse({...q,reason:' '}).success).toBe(false);
  expect(adminCommandSchema.safeParse({...q,role:'admin'}).success).toBe(false);
 });
 it('bounds local date windows and rejects invalid calendar dates',()=>{
  const q={operation:'metrics',expectedActorId:actor,businessId:actor,dateFrom:'2026-03-29',dateTo:'2026-03-29'};
  expect(insightsCommandSchema.safeParse(q).success).toBe(true);
  expect(insightsCommandSchema.safeParse({...q,dateTo:'2027-03-29'}).success).toBe(false);
  expect(insightsCommandSchema.safeParse({...q,dateFrom:'2026-02-30'}).success).toBe(false);
  expect(insightsCommandSchema.safeParse({...q,dateTo:'2026-03-28'}).success).toBe(false);
 });
 it('rejects unbounded browsing and arbitrary support privacy processing',()=>{
  expect(adminCommandSchema.safeParse({operation:'customers',expectedActorId:actor}).success).toBe(false);
  expect(insightsCommandSchema.safeParse({operation:'customers',expectedActorId:actor,businessId:actor,limit:51}).success).toBe(false);
  expect(adminCommandSchema.safeParse({operation:'supportAction',expectedActorId:actor,id:actor,status:'deleted',reason:'reason',expectedState:'received',requestId:actor}).success).toBe(false);
 });
});
