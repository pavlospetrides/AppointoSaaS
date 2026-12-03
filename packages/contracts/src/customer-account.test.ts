import {describe,it,expect} from 'vitest';
import {accountCommandSchema,publicReviewPageSchema} from './customer-account.ts';
const expectedActorId='10000000-0000-4000-8000-000000000001';
describe('customer account boundary',()=>{
 it('rejects fractional, out-of-range ratings, excess text and spoofed ownership',()=>{
  const q={operation:'review',expectedActorId,appointmentId:expectedActorId,rating:5,body:''};
  expect(accountCommandSchema.safeParse(q).success).toBe(true);
  for(const delta of [{rating:0},{rating:6},{rating:1.5},{body:'a'.repeat(2001)},{customerId:expectedActorId},{businessId:expectedActorId}])expect(accountCommandSchema.safeParse({...q,...delta}).success).toBe(false);
 });
 it('bounds pagination and excludes protected profile attributes',()=>{
  expect(accountCommandSchema.safeParse({operation:'favorites',expectedActorId,limit:51}).success).toBe(false);
  expect(accountCommandSchema.safeParse({operation:'saveProfile',expectedActorId,displayName:'Member',locale:'en',preferences:{appearance:'system',city:'',emailNotifications:false,pushNotifications:false},role:'owner'}).success).toBe(false);
 });
 it('keeps honest zero reviews and rejects private fields',()=>{
  expect(publicReviewPageSchema.parse({average:null,count:0,reviews:[],nextOffset:null}).average).toBe(null);
  expect(publicReviewPageSchema.safeParse({average:null,count:0,reviews:[],nextOffset:null,customerId:expectedActorId}).success).toBe(false);
 });
});
