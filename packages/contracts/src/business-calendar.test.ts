import {describe,it,expect} from 'vitest';
import {businessCalendarQuerySchema,managementPrepareSchema,businessCustomerQuerySchema} from './business-calendar';
const businessId='30000000-0000-4000-8000-000000000001',expectedActorId='10000000-0000-4000-8000-000000000001';
describe('protected calendar contracts',()=>{
 it('caps local windows and pagination without assuming elapsed day lengths',()=>{
  expect(businessCalendarQuerySchema.safeParse({businessId,expectedActorId,dateFrom:'2027-03-22',dateTo:'2027-03-28',limit:100}).success).toBe(true);
  for(const extra of [{dateTo:'2027-03-29'},{limit:101},{offset:-1},{limit:'20'},{dateFrom:'2027-02-29'}])expect(businessCalendarQuerySchema.safeParse({businessId,expectedActorId,dateFrom:'2027-03-22',dateTo:'2027-03-28',...extra}).success).toBe(false);
 });
 it('rejects unknown customer lookup fields and unbounded search',()=>{
  expect(businessCustomerQuerySchema.safeParse({businessId,expectedActorId,search:'x'.repeat(101)}).success).toBe(false);
  expect(businessCustomerQuerySchema.safeParse({businessId,expectedActorId,email:'someone@example.invalid'}).success).toBe(false);
 });
 it('does not allow a browser to choose a different fence inside a saved payload',()=>{
  expect(managementPrepareSchema.safeParse({businessId,expectedActorId,expectedToken:null,intent:{operation:'manual',payload:{serviceId:businessId,locationId:businessId,startsAt:'2026-12-10T10:00:00Z',expectedPriceCents:1500,idempotencyKey:'test-manual-key',contactName:'Fictional',contactPhone:'22000000',expectedRecoveryToken:null}}}).success).toBe(false);
 });
});
