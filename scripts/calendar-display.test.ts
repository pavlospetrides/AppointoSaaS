import {describe,it,expect} from 'vitest';
import {cyprusTime} from '../apps/web/src/calendar/copy';
describe('Cyprus operational display',()=>{
 it('distinguishes both real instants in the repeated autumn hour',()=>{
  const first=cyprusTime('2027-10-31T00:30:00Z','en'),second=cyprusTime('2027-10-31T01:30:00Z','en');
  expect(first).toContain('03:30');expect(second).toContain('03:30');expect(first).toContain('GMT+3');expect(second).toContain('GMT+2');expect(first).not.toBe(second);
 });
 it('formats the same Cyprus local date across English and Greek',()=>{
  expect(cyprusTime('2026-12-02T22:30:00Z','en')).toContain('03 Dec 2026');
  expect(cyprusTime('2026-12-02T22:30:00Z','el')).toContain('00:30');
 });
});
