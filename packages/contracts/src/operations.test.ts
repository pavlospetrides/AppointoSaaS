import {it,expect} from 'vitest';
import {operationalMutationSchema,operationalSettingsSchema,operationalExceptionSchema,publicStaffSchema} from './operations';
it('rejects role or tenant identity injection and fractional cents',()=>{
 const input={action:'service',businessId:'30000000-0000-4000-8000-000000000001',id:null,definition:{name:'Fictional',description:'',categoryId:'20000000-0000-4000-8000-000000000001',priceCents:1999,durationMinutes:30,bufferBeforeMinutes:0,bufferAfterMinutes:0,active:true,locationIds:[],staffIds:[]}};
 expect(operationalMutationSchema.safeParse(input).success).toBe(true);
 expect(operationalMutationSchema.safeParse({...input,role:'owner'}).success).toBe(false);
 expect(operationalMutationSchema.safeParse({...input,definition:{...input.definition,priceCents:19.99}}).success).toBe(false);
 expect(operationalMutationSchema.safeParse({...input,definition:{...input.definition,business_id:input.businessId}}).success).toBe(false);
});
it('enforces policy bounds and explicit DST offset domain',()=>{
 expect(operationalSettingsSchema.safeParse({leadMinutes:1440,horizonDays:1,cancellationCutoffMinutes:1440,slotStepMinutes:15}).success).toBe(false);
 expect(operationalExceptionSchema.safeParse({kind:'location',targetId:'40000000-0000-4000-8000-000000000001',startsLocal:'2026-10-25T03:30',endsLocal:'2026-10-25T04:30',startOffset:150,endOffset:null,reason:''}).success).toBe(false);
});
it('public staff contract refuses Auth identifiers and private schedules',()=>{
 const input={id:'60000000-0000-4000-8000-000000000001',name:'Fictional provider',serviceIds:[],locationIds:[]};
 expect(publicStaffSchema.safeParse(input).success).toBe(true);
 for(const field of ['user_id','userId','email','hours','reason'])expect(publicStaffSchema.safeParse({...input,[field]:'private'}).success).toBe(false);
});
it('accepts inverse public qualifications accumulated through many individually bounded mutations',()=>{
 const serviceIds=Array.from({length:101},(_,i)=>`50000000-0000-4000-8000-${String(i).padStart(12,'0')}`);
 expect(publicStaffSchema.safeParse({id:'60000000-0000-4000-8000-000000000001',name:'Fictional provider',serviceIds,locationIds:[]}).success).toBe(true);
});
