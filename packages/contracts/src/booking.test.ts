import {describe,it,expect} from 'vitest';
import {createBookingSchema,manualBookingSchema,rescheduleBookingSchema,cancelBookingSchema,bookingConfirmationSchema} from './booking';
const id='50000000-0000-4000-8000-000000000001';
const input={serviceId:id,locationId:id,startsAt:'2026-12-10T10:00:00Z',expectedPriceCents:1500,idempotencyKey:'booking-request-01'};
describe('shared booking contracts',()=>{
 it('normalizes optional source/provider, preserves authoritative integer price',()=>{
  expect(createBookingSchema.parse(input)).toMatchObject({source:'web',staffId:null,expectedPriceCents:1500});
 });
 it.each([{customerUserId:id},{expectedPriceCents:15.5},{startsAt:'2026-12-10T10:00:30Z'},{idempotencyKey:'short'},{source:'manual'},{expectedPriceCents:'1500'}])('rejects spoofed identity or invalid inputs %j',extra=>{
  expect(createBookingSchema.safeParse({...input,...extra}).success).toBe(false);
 });
 it('manual contact is minimal and strict',()=>{
  expect(manualBookingSchema.parse({...input,contactName:' Fictional caller ',contactPhone:'+35700000000'}).contactName).toBe('Fictional caller');
  expect(manualBookingSchema.safeParse({...input,contactName:'Fictional',contactPhone:'123',clinicalNotes:'no'}).success).toBe(false);
 });
 it('requires optimistic versions and bounded reason',()=>{
  expect(cancelBookingSchema.safeParse({id,expectedVersion:0,idempotencyKey:'cancel-01'}).success).toBe(false);
  expect(cancelBookingSchema.safeParse({id,expectedVersion:1,idempotencyKey:'cancel-01',reason:'a'.repeat(301)}).success).toBe(false);
  expect(rescheduleBookingSchema.safeParse({id,expectedVersion:1,startsAt:input.startsAt,expectedPriceCents:1500,idempotencyKey:'move-001'}).success).toBe(true);
 });
 it('never accepts a fabricated partial confirmation',()=>{
  expect(bookingConfirmationSchema.safeParse({status:'confirmed',reference:'fake'}).success).toBe(false);
 });
});
