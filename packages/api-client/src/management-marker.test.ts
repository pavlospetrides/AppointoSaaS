import {describe,it,expect} from 'vitest';
import {readManagementMarker,writeManagementMarker,clearManagementMarker} from './management-marker';
const actor='10000000-0000-4000-8000-000000000001',businessId='30000000-0000-4000-8000-000000000001',id='70000000-0000-4000-8000-000000000001';
const marker={version:1 as const,id,actorId:actor,businessId,token:null};
function fixture(){const values=new Map<string,string>();return {values,storage:{getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);},removeItem:(key:string)=>{values.delete(key);}}};}
describe('contact-free management preparation recovery',()=>{
 it('persists only opaque identity and scope before dispatch and preserves exact bytes',()=>{
  const {storage,values}=fixture();const raw=writeManagementMarker(storage,actor,marker);expect(JSON.parse(raw)).toEqual(marker);expect(readManagementMarker(storage,actor)).toEqual({kind:'pending',raw,marker});expect([...values.values()][0]).not.toMatch(/contactName|contactPhone|payload/);
 });
 it('never overwrites an uncertain request, including corruption or another actor envelope',()=>{
  const {storage,values}=fixture();writeManagementMarker(storage,actor,marker);expect(()=>writeManagementMarker(storage,actor,{...marker,id:businessId})).toThrow();
  values.set(`rantelio.management.v1.${actor}`,'{corrupt');expect(readManagementMarker(storage,actor)?.kind).toBe('corrupt');expect(()=>writeManagementMarker(storage,actor,marker)).toThrow();
 });
 it('clears only the explicitly reviewed exact raw record',()=>{
  const {storage,values}=fixture();const raw=writeManagementMarker(storage,actor,marker);values.set(`rantelio.management.v1.${actor}`,raw+' ');expect(clearManagementMarker(storage,actor,raw)).toBe(false);expect(clearManagementMarker(storage,actor,raw+' ')).toBe(true);
 });
 it('does not expose another account marker',()=>{
  const {storage}=fixture();writeManagementMarker(storage,actor,marker);expect(readManagementMarker(storage,businessId)).toBeNull();
 });
});
