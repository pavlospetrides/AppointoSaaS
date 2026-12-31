import {describe,it,expect} from 'vitest';
import {dayToIntervals,intervalsToDay,weekToIntervals,copyWeek,serviceDefinition,staffDefinition,onboardingError} from './onboarding-ux';
import type {OperationalWorkspace,OwnerBusiness} from '@rantelio/contracts';
it('keeps the exact RPC reason and supplies an actionable remedy when the database has no hint',()=>{
 const failure=Object.assign(new Error('ONBOARDING_VALIDATION'),{name:'OnboardingRpcError',reason:'RESERVATION_CONFLICT',details:'Maria: Monday',hint:''});
 expect(onboardingError(failure,'en')).toContain('RESERVATION_CONFLICT');expect(onboardingError(failure,'en')).toContain('confirmed appointment');
 expect(onboardingError(new Error('Secure session exceeds the supported size.'),'en')).toContain('Secure session exceeds the supported size.');
});
import {onboardingStep} from './onboarding';
const location='10000000-0000-4000-8000-000000000001',category='20000000-0000-4000-8000-000000000001',service='30000000-0000-4000-8000-000000000001',staff='40000000-0000-4000-8000-000000000001',actor='50000000-0000-4000-8000-000000000001';
const business={categoryId:category,location:{id:location}} as OwnerBusiness;
const workspace={services:[{id:service,active:true,category_id:category}],staff:[{id:staff,active:true,user_id:actor}],locations:[{id:location,active:true}],serviceLocations:[],staffLocations:[],staffServices:[]} as unknown as OperationalWorkspace;
it('prevents duplicate owner creation and disallows managers linking themselves as owner',()=>{
 expect(()=>staffDefinition({...workspace,role:'owner'},{name:'Owner',owner:true},null,actor)).toThrow('OWNER_EXISTS');
 expect(()=>staffDefinition({...workspace,role:'manager',staff:[]},{name:'Manager',owner:true},null,actor)).toThrow('OWNER_EXISTS');
 expect(staffDefinition({...workspace,role:'owner',staff:[]},{name:'Owner',owner:true},null,actor).userId).toBe(actor);
 expect(staffDefinition({...workspace,role:'owner',staff:[{...workspace.staff[0]!,active:false}]},{name:'Owner',owner:true},staff,actor).userId).toBe(actor);
});

it('resumes Step5 when only one of two professionals has saved hours',()=>{
 const other='40000000-0000-4000-8000-000000000002',profile={...business,name:'Studio',slug:'studio',description:'Complete saved business description',publicContact:{phone:'22000000'}} as OwnerBusiness;
 const saved={...workspace,staff:[{id:staff,active:true},{id:other,active:true}],serviceLocations:[{service_id:service,location_id:location}],staffLocations:[{staff_id:staff,location_id:location},{staff_id:other,location_id:location}],staffServices:[{staff_id:staff,service_id:service},{staff_id:other,service_id:service}],locationHours:[{location_id:location}],staffHours:[{staff_id:staff,location_id:location}],settings:{}} as unknown as OperationalWorkspace;
 expect(onboardingStep(profile,saved)).toBe(5);
 expect(onboardingStep(profile,{...saved,staffHours:[...saved.staffHours,{...saved.staffHours[0]!,staff_id:other}]})).toBe(7);
});
describe('friendly onboarding preserves canonical meaning',()=>{
 it('converts two breaks into exactly three canonical intervals',()=>expect(dayToIntervals(1,{working:true,start:'09:00',end:'19:00',breaks:[{start:'12:00',end:'13:00'},{start:'15:00',end:'16:00'}]})).toEqual([{weekday:1,start:'09:00',end:'12:00'},{weekday:1,start:'13:00',end:'15:00'},{weekday:1,start:'16:00',end:'19:00'}]));
 it('roundtrips overnight schedules and midnight without filling breaks',()=>{
  for(const rows of [[{weekday:1,start:'22:00',end:'02:00'}],[{weekday:1,start:'09:00',end:'13:00'},{weekday:1,start:'15:00',end:'24:00'}]])expect(dayToIntervals(1,intervalsToDay(rows,1))).toEqual(rows);
 });
 it('rejects overlapping or outside breaks before persistence',()=>{expect(()=>dayToIntervals(1,{working:true,start:'09:00',end:'18:00',breaks:[{start:'12:00',end:'14:00'},{start:'13:00',end:'15:00'}]})).toThrow('BREAK_OVERLAP');expect(()=>dayToIntervals(1,{working:true,start:'09:00',end:'18:00',breaks:[{start:'08:00',end:'10:00'}]})).toThrow();});
 it('copies a week without shared mutable breaks and preserves days off',()=>{const week=Array.from({length:7},()=>({working:false,start:'09:00',end:'18:00',breaks:[] as {start:string;end:string}[]}));week[1]!.working=true;week[1]!.breaks.push({start:'12:00',end:'13:00'});const copy=copyWeek(week);copy[1]!.breaks[0]!.start='11:00';expect(week[1]!.breaks[0]!.start).toBe('12:00');expect(copy[0]!.working).toBe(false);});
 it('assigns a new active service to the saved location and inherited category',()=>expect(serviceDefinition(business,workspace,{name:'Haircut',description:'',price:'25,50',duration:'30',before:'0',after:'0'},null)).toMatchObject({categoryId:category,active:true,locationIds:[location],staffIds:[],priceCents:2550}));
 it('preserves explicit assignments on service and professional edits',()=>{
  expect(serviceDefinition(business,workspace,{name:'Haircut',description:'',price:'25',duration:'30',before:'0',after:'0'},service)).toMatchObject({locationIds:[],staffIds:[]});
  expect(staffDefinition(workspace,{name:'Maria',owner:false},staff,actor)).toMatchObject({serviceIds:[],locationIds:[],userId:actor});
 });
 it('defaults new staff to relevant services/location without creating an account',()=>expect(staffDefinition(workspace,{name:'Maria',owner:false},null,actor)).toMatchObject({active:true,serviceIds:[service],locationIds:[location],userId:null}));
 it('rejects overnight overlap across the weekly boundary before saving any targets',()=>{const week=Array.from({length:7},()=>({working:false,start:'09:00',end:'18:00',breaks:[]}));week[6]={working:true,start:'22:00',end:'02:00',breaks:[]};week[0]={working:true,start:'01:00',end:'03:00',breaks:[]};expect(()=>weekToIntervals(week)).toThrow('SCHEDULE_OVERLAP');});
 it('places post-midnight work on the next weekday including Sunday rollover',()=>{
  expect(dayToIntervals(1,{working:true,start:'22:00',end:'06:00',breaks:[{start:'01:00',end:'02:00'}]})).toEqual([{weekday:1,start:'22:00',end:'01:00'},{weekday:2,start:'02:00',end:'06:00'}]);
  expect(dayToIntervals(6,{working:true,start:'22:00',end:'02:00',breaks:[{start:'23:30',end:'00:30'}]})).toEqual([{weekday:6,start:'22:00',end:'23:30'},{weekday:0,start:'00:30',end:'02:00'}]);
 });
});
