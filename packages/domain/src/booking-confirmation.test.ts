import {expect,it} from 'vitest';
import {bookingConfirmationLines,schedulePrintFeedback} from './booking-confirmation';
import type {CustomerAppointment} from '@rantelio/contracts';
it('renders persisted values, EUR and Cyprus civil time without payment or tax invention',()=>{
 const a={businessName:'Persisted studio',address:'12 Actual Road',city:'Limassol',reference:'persisted-reference',serviceName:'Persisted haircut',staffName:'Actual professional',staffId:'assigned-id',priceCents:1890,startsAt:'2026-12-23T10:00:00Z',endsAt:'2026-12-23T10:30:00Z'} as CustomerAppointment;
 const result=bookingConfirmationLines(a,'en'),rows=result.rows.flat().join(' ');expect(result.business).toBe(a.businessName);expect(result.location).toBe('12 Actual Road, Limassol');expect(rows).toContain('12:00 – 12:30 (Europe/Nicosia)');expect(rows).toContain('€18.90');expect(rows).toContain(a.reference);expect(rows).toContain(a.staffName);expect(result.pay).toBe('Pay cash at the business');expect(result.collected).toBe('No payment collected');expect(result.notice).toContain('not a financial or tax receipt');
});
it('cancels the finite haptic sequence and prevents already queued callbacks firing',()=>{
 const tasks:{task:()=>void;delay:number}[]=[],cancelled:unknown[]=[],pulses:number[]=[];
 const stop=schedulePrintFeedback((task,delay)=>{const entry={task,delay};tasks.push(entry);return entry;},id=>cancelled.push(id),()=>pulses.push(1));
 expect(tasks).toHaveLength(6);expect(Math.max(...tasks.map(t=>t.delay))).toBeLessThan(2300);tasks[0]!.task();stop();tasks.forEach(t=>t.task());expect(pulses).toHaveLength(1);expect(cancelled).toHaveLength(6);
});
