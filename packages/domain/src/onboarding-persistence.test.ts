import {expect,it} from 'vitest';
import type {OnboardingOperation,OperationalWorkspace} from '@rantelio/contracts';
import {assertPersistedOperation} from './onboarding-persistence';
const id='10000000-0000-4000-8000-000000000001';
const workspace={locationHours:[{location_id:id,weekday:1,local_start:'09:00:00',local_end:'17:00:00'}],staffHours:[],scheduleAuthorizations:[]} as unknown as OperationalWorkspace;
const command:OnboardingOperation={action:'schedules',businessId:id,expectedActorId:id,requestId:id,id:null,definition:{targets:[{locationId:id,staffId:null,intervals:[{weekday:1,start:'09:00',end:'18:00'}]}]}};
it('rejects a successful batch receipt when authoritative hours differ',()=>{
 expect(()=>assertPersistedOperation(command,{saved:1},workspace,'en')).toThrow(/server did not confirm/);
 const next=JSON.parse(JSON.stringify(command)) as OnboardingOperation;if(next.action==='schedules')next.definition.targets[0]!.intervals[0]!.end='17:00';
 expect(()=>assertPersistedOperation(next,{saved:1},workspace,'en')).not.toThrow();
});
it('requires the exact extended-hours authorization as well as saved intervals',()=>{
 const next=JSON.parse(JSON.stringify(command)) as OnboardingOperation;if(next.action==='schedules'){next.definition.targets[0]!.intervals[0]!.end='17:00';next.definition.targets[0]!.staffId=id;next.definition.targets[0]!.extendedHours='bookable';}
 const data={...workspace,staffHours:[{location_id:id,staff_id:id,weekday:1,local_start:'09:00:00',local_end:'17:00:00'}]} as OperationalWorkspace;
 expect(()=>assertPersistedOperation(next,{saved:1},data,'en')).toThrow();
 data.scheduleAuthorizations=[{locationId:id,staffId:id,mode:'bookable',intervals:[{weekday:1,start:'09:00',end:'17:00'}]}];
 expect(()=>assertPersistedOperation(next,{saved:1},data,'en')).not.toThrow();
});
it('preserves an existing account association when a manager omits the owner-only userId field',()=>{
 const command:OnboardingOperation={businessId:id,expectedActorId:id,requestId:id,id,action:'staff',definition:{publicName:'Actual professional',active:true,locationIds:[id],serviceIds:[id]}};
 const data={staff:[{id,public_name:'Actual professional',active:true,user_id:id}],staffLocations:[{staff_id:id,location_id:id}],staffServices:[{staff_id:id,service_id:id}]} as unknown as OperationalWorkspace;
 expect(()=>assertPersistedOperation(command,{id},data,'en')).not.toThrow();
 if(command.action==='staff')command.definition.userId=null;
 expect(()=>assertPersistedOperation(command,{id},data,'en')).toThrow();
});
