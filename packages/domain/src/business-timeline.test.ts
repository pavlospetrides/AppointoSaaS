import {describe,it,expect} from 'vitest';
import {businessTimeline,employeeColors,timelineClock} from './business-timeline';
const appointment=(id:string,start:string,end:string,staffId=id)=>({id,staffId,startsAt:`2026-12-10T${start}:00Z`,endsAt:`2026-12-10T${end}:00Z`});
describe('shared business timeline',()=>{
 it('allocates distinct stable employee colors regardless of roster order',()=>{
  const ids=Array.from({length:400},(_,i)=>`employee-${i}`),colors=employeeColors(ids);
  expect(new Set(colors.values()).size).toBe(ids.length);
  expect([...employeeColors(ids.reverse())]).toEqual([...colors]);
 });
 it('separates simultaneous and transitively overlapping appointments',()=>{
  const rows=[appointment('a','08:00','09:00'),appointment('b','08:30','09:30'),appointment('c','09:00','10:00'),appointment('d','11:00','12:00')];
  const placed=businessTimeline('2026-12-10',rows).placed;
  expect(placed.map(p=>[p.lane,p.columns])).toEqual([[0,2],[1,2],[0,2],[0,1]]);
 });
 it('reserves readable lanes for short appointments without hiding adjacent cards',()=>{
  const rows=[appointment('a','08:00','08:15'),appointment('b','08:15','08:30')];
  expect(businessTimeline('2026-12-10',rows).placed.map(p=>p.columns)).toEqual([2,2]);
 });
 it('clips overnight records and ignores records outside the selected day',()=>{
  const timeline=businessTimeline('2026-12-11',[appointment('night','21:30','23:30'),appointment('old','08:00','09:00')]);
  expect(timeline.placed).toHaveLength(1);expect(timeline.placed[0]?.start).toBe(0);expect(timeline.start).toBe(0);
 });
 it('preserves both autumn folds with different UTC instants and offsets',()=>{
  const timeline=businessTimeline('2027-10-31',[{id:'a',staffId:'a',startsAt:'2027-10-31T00:00:00Z',endsAt:'2027-10-31T00:30:00Z'},{id:'b',staffId:'b',startsAt:'2027-10-31T01:00:00Z',endsAt:'2027-10-31T01:30:00Z'}]);
  expect(timeline.placed.map(p=>p.start)).toEqual([180,240]);
  expect(timelineClock(timeline.instant(180),'en',true)).toContain('GMT+3');expect(timelineClock(timeline.instant(240),'en',true)).toContain('GMT+2');
 });
 it('keeps an empty day interactive without declaring any time available',()=>{
  const timeline=businessTimeline('2026-12-10',[]);expect(timeline.hours).toHaveLength(12);expect(timeline.placed).toEqual([]);expect(timeline.instant(480)).toBe('2026-12-10T06:00:00.000Z');
 });
});
