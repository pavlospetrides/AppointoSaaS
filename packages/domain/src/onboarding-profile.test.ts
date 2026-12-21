import {expect,it} from 'vitest';
import {prepareProfile,profileSaveMatches,reviewRequirements} from './onboarding-profile';
import type {BusinessDraft,OnboardingSnapshot} from '@rantelio/contracts';
const draft:BusinessDraft={name:'BarberS',slug:'pending-123',description:'A description long enough for the installed publication gate.',categoryId:'10000000-0000-4000-8000-000000000001',phone:'+357 99 000 000',email:'',website:'example.com',location:null};
it('replaces provisional slugs deterministically and normalizes optional website input',()=>{
 const next=prepareProfile(draft,'12345678-0000-4000-8000-000000000001');
 expect(next.slug).toBe('barbers-12345678000040008000000000000001');expect(next.website).toBe('https://example.com');
 expect(prepareProfile({...next,website:''},'id').website).toBe('');
 expect(prepareProfile({...draft,name:'Κομμωτήριο'},'123').slug).toMatch(/^business-/);
});
it.each(['javascript:alert(1)','https://user:pass@example.com','https://example.com\\evil','https://example.com bad'])('rejects unsafe website %s',website=>expect(()=>prepareProfile({...draft,website},'123')).toThrow(/Website/));
it('does not equate a successful response with authoritative persistence',()=>{
 const expected=prepareProfile(draft,'123');expect(profileSaveMatches(expected,{...expected,website:''})).toBe('website');
 expect(profileSaveMatches(expected,{...expected,location:expected.location})).toBeNull();
});
it('rejects a nonempty phone made only of formatting characters',()=>{expect(()=>prepareProfile({...draft,phone:'()----'},'123')).toThrow(/Public phone/);});
it('generates a publishable slug even when the business name starts with Pending',()=>{expect(prepareProfile({...draft,name:'Pending Studio'},'123').slug).toBe('business-123');});
it('identifies exact profile blockers and never requires a website or email',()=>{
 const snapshot={business:{...draft,slug:'pending-123',publicContact:{phone:'',email:'',website:''},location:null},workspace:{},readiness:{profileReady:false,configurationReady:false,missing:['profile','location','staffHours']}} as unknown as OnboardingSnapshot;
 const issues=reviewRequirements(snapshot,'en');expect(issues.map(i=>i.field)).toEqual(expect.arrayContaining(['slug','phone','location','staffHours']));expect(issues.some(i=>/website|email/i.test(i.message))).toBe(false);
});
