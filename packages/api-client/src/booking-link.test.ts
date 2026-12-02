import {describe,it,expect} from 'vitest';
import {canonicalBookingUrl} from './booking-link';
describe('canonical business booking links',()=>{
 it('uses the configured public origin and actual slug',()=>{
  expect(canonicalBookingUrl('https://rantelio.example','fictional-barber','https://business.rantelio.example')).toBe('https://rantelio.example/book/fictional-barber');
 });
 it('does not generate localhost URLs for a remotely served application',()=>{
  expect(canonicalBookingUrl('http://localhost:3000','fictional-barber','https://business.rantelio.example')).toBeNull();
  expect(canonicalBookingUrl('http://127.0.0.1:3000','fictional-barber','https://business.rantelio.example')).toBeNull();
 });
 it('permits explicit local development and rejects missing or invalid configuration',()=>{
  expect(canonicalBookingUrl('http://localhost:3000','fictional-barber','http://localhost:3000')).toBe('http://localhost:3000/book/fictional-barber');
  expect(canonicalBookingUrl(null,'fictional-barber','https://business.rantelio.example')).toBeNull();
  expect(canonicalBookingUrl('javascript:alert(1)','fictional-barber','https://business.rantelio.example')).toBeNull();
 });
});
