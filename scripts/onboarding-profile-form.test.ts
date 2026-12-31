import {expect,it} from 'vitest';
import {onboardingProfileFromForm} from '../apps/web/src/business/onboarding-profile-form';
import type {OwnerBusiness} from '@rantelio/contracts';
const id='30000000-0000-4000-8000-000000000099';
const prior={id,name:'Original',slug:'pending-123',description:'',categoryId:'20000000-0000-4000-8000-000000000001',publicContact:{phone:'',email:'',website:''},location:null} as OwnerBusiness;
const form=()=>{const f=new FormData();for(const [k,v]of Object.entries({name:'New name',categoryId:prior.categoryId,phone:'+357 22000000',website:'example.com'}))f.set(k,v);return f;};
it('generates the slug from the saved identity and accepts optional description',()=>{
 const value=onboardingProfileFromForm(form(),1,id,prior,'en');expect(value.slug).toBe('new-name-30000000000040008000000000000099');expect(value.description).toBe('');expect(value.website).toBe('https://example.com');
});
it('keeps an existing custom slug and other profile fields while saving a location',()=>{
 const f=new FormData();f.set('address','1 Test Road');f.set('city','Limassol');f.set('district','Limassol');
 const value=onboardingProfileFromForm(f,2,id,{...prior,slug:'custom-studio'},'en');expect(value.slug).toBe('custom-studio');expect(value.location?.latitude).toBeNull();
});
it('returns actionable validation instead of discarding user input',()=>{
 const f=form();f.set('website','javascript:alert(1)');expect(()=>onboardingProfileFromForm(f,1,id,prior,'en')).toThrow(/Website/);expect(f.get('name')).toBe('New name');
});
