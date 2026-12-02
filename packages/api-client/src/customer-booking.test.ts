import {describe,it,expect} from 'vitest';
import {readPendingIntent,writePendingIntent,loadAllSlots,formatCyprusInstant,calendarEvent} from './customer-booking';
const uid='10000000-0000-4000-8000-000000000003';
const payload={serviceId:'50000000-0000-4000-8000-000000000001',locationId:'40000000-0000-4000-8000-000000000001',staffId:null,startsAt:'2026-12-10T10:00:00Z',expectedPriceCents:1500,idempotencyKey:'intent-key-1',source:'web' as const};
describe('customer booking recovery',()=>{
 it('persists an exact canonical payload across restart and isolates accounts',async()=>{
  const data=new Map<string,string>();const storage={getItem:async(k:string)=>data.get(k)??null,setItem:async(k:string,v:string)=>{data.set(k,v);},removeItem:async(k:string)=>{data.delete(k);}};
  await writePendingIntent(storage,uid,{operation:'create',payload});
  expect(await readPendingIntent(storage,uid)).toEqual({operation:'create',payload});
  expect(await readPendingIntent(storage,'10000000-0000-4000-8000-000000000004')).toBeNull();
  expect([...data.values()].join()).not.toContain('token');
 });
 it('fails closed on corrupted or credential-bearing persisted data',async()=>{
  const storage={getItem:async()=>JSON.stringify({operation:'create',payload,access_token:'secret'}),setItem:async()=>{},removeItem:async()=>{}};
  await expect(readPendingIntent(storage,uid)).rejects.toMatchObject({code:'IDEMPOTENCY_CONFLICT'});
 });
 it('loads all pages rather than silently truncating after fifty results',async()=>{
  const cursors:(string|null)[]=[];
  const result=await loadAllSlots(async cursor=>{cursors.push(cursor);return {offers:[],nextCursor:cursor===null?'page2':null};});
  expect(result).toEqual([]);expect(cursors).toEqual([null,'page2']);
 });
 it('rejects repeated cursors rather than looping forever',async()=>{
  await expect(loadAllSlots(async()=>({offers:[],nextCursor:'same'}))).rejects.toThrow();
 });
 it('distinguishes both real autumn instants with their UTC offsets',()=>{
  const first=formatCyprusInstant('2027-10-31T00:30:00Z','en');const second=formatCyprusInstant('2027-10-31T01:30:00Z','en');
  expect(first).not.toEqual(second);expect(first).toContain('GMT+3');expect(second).toContain('GMT+2');
 });
 it('escapes calendar fields and uses UTC identities without customer data',()=>{
  const event=calendarEvent({id:uid,startsAt:payload.startsAt,endsAt:'2026-12-10T10:30:00Z',serviceName:'Hair\nBEGIN:VEVENT',businessName:'A, B',address:'C; D'});
  expect(event).toContain('DTSTART:20261210T100000Z');expect(event).toContain('Hair\\nBEGIN:VEVENT');expect(event).not.toContain('ATTENDEE');
 });
});
