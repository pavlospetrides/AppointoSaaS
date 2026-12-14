import {describe,it,expect} from 'vitest';
import {onboardingOperationSchema} from './onboarding';
const id='40000000-0000-4000-8000-000000000001';
describe('onboarding mutation boundary',()=>{
 it('requires a durable actor and request key for service creation',()=>{
  const command={action:'service',businessId:id,expectedActorId:id,requestId:id,id:null,definition:{name:'Haircut',description:'',categoryId:id,priceCents:2500,durationMinutes:30,bufferBeforeMinutes:5,bufferAfterMinutes:10,active:true,locationIds:[id],staffIds:[]}};
  expect(onboardingOperationSchema.safeParse(command).success).toBe(true);
  for(const key of ['requestId','expectedActorId'])expect(onboardingOperationSchema.safeParse({...command,[key]:undefined}).success).toBe(false);
  expect(onboardingOperationSchema.safeParse({...command,definition:{...command.definition,priceCents:25.5}}).success).toBe(false);
  expect(onboardingOperationSchema.safeParse({...command,role:'owner'}).success).toBe(false);
 });
 it('validates booking policies and exception dates with existing contracts',()=>{
  const command={action:'settings',businessId:id,expectedActorId:id,requestId:id,id:null,definition:{leadMinutes:60,horizonDays:60,cancellationCutoffMinutes:1440,slotStepMinutes:15}};
  expect(onboardingOperationSchema.safeParse(command).success).toBe(true);
  expect(onboardingOperationSchema.safeParse({...command,id}).success).toBe(false);
  expect(onboardingOperationSchema.safeParse({...command,definition:{...command.definition,slotStepMinutes:7}}).success).toBe(false);
 });
});
