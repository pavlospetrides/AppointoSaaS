import type {OnboardingOperation,OperationalWorkspace} from '@rantelio/contracts';
import {assertPersistedOperation} from './features/onboarding-persistence';
const id='10000000-0000-4000-8000-000000000001';
it('does not confirm a time-off save when only its reason matches the authoritative row',()=>{
 const command:OnboardingOperation={action:'exception',businessId:id,expectedActorId:id,requestId:id,id:null,definition:{kind:'location',targetId:id,startsLocal:'2027-01-05T10:00',endsLocal:'2027-01-05T11:00',startOffset:null,endOffset:null,reason:'Holiday'}};
 const workspace={closures:[{id,location_id:id,reason:'Holiday',starts_at:'2027-01-05T09:00:00Z',ends_at:'2027-01-05T10:00:00Z'}],timeOff:[]} as unknown as OperationalWorkspace;
 expect(()=>assertPersistedOperation(command,{id},workspace,'en')).toThrow(/server did not confirm/);
 workspace.closures[0]!.starts_at='2027-01-05T08:00:00Z';workspace.closures[0]!.ends_at='2027-01-05T09:00:00Z';
 expect(()=>assertPersistedOperation(command,{id},workspace,'en')).not.toThrow();
});
