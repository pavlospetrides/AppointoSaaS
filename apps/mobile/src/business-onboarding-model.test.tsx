import {copyScheduleDays,profileDraft,restorePendingOperation} from './features/business-onboarding-model';

it('copies both working intervals without filling the midday break',()=>{
 const original=[{weekday:1,start:'09:00',end:'13:00'},{weekday:1,start:'15:00',end:'19:00'},{weekday:2,start:'08:00',end:'12:00'}];
 expect(copyScheduleDays(original,1,[2,3])).toEqual([...original.slice(0,2),{weekday:2,start:'09:00',end:'13:00'},{weekday:2,start:'15:00',end:'19:00'},{weekday:3,start:'09:00',end:'13:00'},{weekday:3,start:'15:00',end:'19:00'}]);
 expect(original).toHaveLength(3);
});
it('does not silently invent geographic coordinates while restoring a profile',()=>{
 const record={name:'Studio',slug:'studio',description:'Description',categoryId:'category',publicContact:{phone:'22000000',email:'',website:''},location:null};
 expect(profileDraft(record).location).toBeNull();
});
it('copies a day with two separate breaks while preserving all three working intervals',()=>{
 const intervals=[{weekday:1,start:'09:00',end:'11:00'},{weekday:1,start:'11:30',end:'13:00'},{weekday:1,start:'15:00',end:'19:00'}];
 expect(copyScheduleDays(intervals,1,[2]).filter(v=>v.weekday===2)).toEqual(intervals.map(v=>({...v,weekday:2})));
});
it('restores only pending operations matching the current actor and business',()=>{
 const pending={actor:'owner',business:'business',requestId:'00000000-0000-4000-8000-000000000001',action:'service',id:null,definition:{name:'Haircut'}};
 expect(restorePendingOperation(JSON.stringify(pending),'owner','business')).toEqual(pending);
 expect(restorePendingOperation(JSON.stringify(pending),'other','business')).toBeNull();
 expect(restorePendingOperation(JSON.stringify({...pending,action:'publish'}),'owner','business')).toBeNull();
 expect(restorePendingOperation('{broken','owner','business')).toBeNull();
});
it('keeps damaged schedule payloads out of the editor without overwriting their recovery evidence',()=>{
 const raw=JSON.stringify({actor:'owner',business:'business',requestId:'00000000-0000-4000-8000-000000000001',action:'schedules',id:null,definition:{targets:[{locationId:'broken',staffId:null,intervals:null}]}});
 expect(restorePendingOperation(raw,'owner','business')).toBeNull();
});
