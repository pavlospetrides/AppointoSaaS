import {describe,it,expect} from 'vitest';
import {readBookingRecovery,clearBookingRecovery} from './customer-booking';
import {createSecureSessionStorage} from './secure-session-storage';
const user='10000000-0000-4000-8000-000000000003';
describe('durable recovery records',()=>{
 it.each(['manifest','chunk','head'])('preserves native %s damage instead of reporting absence or overwriting it',async damage=>{
  const data=new Map<string,string>();const kv={get:async(k:string)=>data.get(k)??null,set:async(k:string,v:string)=>{data.set(k,v);},remove:async(k:string)=>{data.delete(k);}};
  const storage=createSecureSessionStorage(kv,'booking-test',{strictBookingRecovery:true});const key=`rantelio.booking.v1.${user}`;const base=`booking-test.${key}`;
  await storage.setItem(key,'original committed-or-uncertain request');
  if(damage==='manifest')data.set(`${base}.head`,'{bad');else data.delete(damage==='head'?`${base}.head`:`${base}.a.0`);
  const before=new Map(data);expect((await readBookingRecovery(storage,user))?.kind).toBe('corrupt');expect(data).toEqual(before);
  await expect(storage.setItem(key,'new key must not overwrite recovery')).rejects.toThrow();expect(data).toEqual(before);
 });
 it('distinguishes malformed and empty persisted envelopes from absence without deleting bytes',async()=>{
  for(const raw of ['', '{broken',JSON.stringify({access_token:'never upload this'})]){
   let value:string|null=raw;const storage={getItem:async()=>value,setItem:async()=>{},removeItem:async()=>{value=null;}};
   expect(await readBookingRecovery(storage,user)).toEqual({kind:'corrupt',raw});expect(value).toBe(raw);
  }
 });
 it('clears only the explicitly reviewed byte-identical envelope',async()=>{
  let value:string|null='changed';const storage={getItem:async()=>value,setItem:async()=>{},removeItem:async()=>{value=null;}};
  expect(await clearBookingRecovery(storage,user,'old')).toBe(false);expect(value).toBe('changed');
  expect(await clearBookingRecovery(storage,user,'changed')).toBe(true);expect(value).toBeNull();
 });
});
