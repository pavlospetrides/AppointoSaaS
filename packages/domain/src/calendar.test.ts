import {describe,it,expect} from 'vitest';
import {calendarDates,calendarWindow,calendarSegments} from './calendar';
describe('Cyprus operational calendar',()=>{
 it('uses local midnight boundaries across 23 and 25 hour days',()=>{
  expect(calendarWindow('2027-03-28',1)).toEqual({from:'2027-03-27T22:00:00.000Z',until:'2027-03-28T21:00:00.000Z'});
  expect(calendarWindow('2027-10-31',1)).toEqual({from:'2027-10-30T21:00:00.000Z',until:'2027-10-31T22:00:00.000Z'});
 });
 it('uses Monday week boundaries with Sunday in the preceding week',()=>{
  expect(calendarDates('2027-01-03','week')).toEqual(['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03']);
 });
 it('clips intersecting overnight occupied ranges without duplicate identities',()=>{
  const rows=calendarSegments('2026-12-03','2026-12-02T21:30:00Z','2026-12-03T00:30:00Z');
  expect(rows).toEqual({start:0,end:150});
  expect(calendarSegments('2026-12-03','2026-12-02T20:00:00Z','2026-12-02T21:00:00Z')).toBeNull();
 });
 it('rejects invalid date and unbounded window inputs',()=>{
  expect(()=>calendarWindow('2027-02-29',1)).toThrow();
  expect(()=>calendarWindow('2026-12-03',8)).toThrow();
 });
});
