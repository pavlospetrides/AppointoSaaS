import { describe,it,expect } from 'vitest';
import { draftFromBusiness,profileFromForm,publicationProgress } from '../apps/web/src/business/form';
describe('owner business form',()=>{
  it('only counts descriptions meeting publication minimum after trimming',()=>{
    const business={name:'Fictional studio',slug:'fictional-studio',description:'x'.repeat(19),publicContact:{phone:'123456'},location:{}};
    expect(publicationProgress(business)).toBe(4);
    expect(publicationProgress({...business,description:' '+ 'x'.repeat(19)+' '})).toBe(4);
    expect(publicationProgress({...business,description:'x'.repeat(20)})).toBe(5);
  });
  it('rejects clearing an already saved location instead of reporting a false save',()=>{
    const form=new FormData();
    for(const [key,value] of Object.entries({name:'Fictional studio',slug:'fictional-studio',categoryId:'20000000-0000-4000-8000-000000000001'}))form.set(key,value);
    expect(()=>profileFromForm(form,true)).toThrow();
  });
  it('keeps an absent location as a resumable draft',()=>{
    const form=new FormData();
    for(const [key,value] of Object.entries({name:'Fictional studio',slug:'fictional-studio',categoryId:'20000000-0000-4000-8000-000000000001'})) form.set(key,value);
    expect(profileFromForm(form).location).toBeNull();
  });
  it('rejects partial coordinates instead of silently turning blanks into zero',()=>{
    const form=new FormData();
    for(const [key,value] of Object.entries({name:'Fictional studio',slug:'fictional-studio',categoryId:'20000000-0000-4000-8000-000000000001',address:'1 Fictional Road',city:'Limassol',district:'Limassol',latitude:'34'})) form.set(key,value);
    expect(()=>profileFromForm(form)).toThrow();
  });
  it('copies only editable fields from owner records',()=>{
    const owner={name:'Fictional studio',slug:'fictional-studio',description:'Test',categoryId:'category',publicContact:{phone:'123456',email:'',website:''},location:null,status:'published',verificationState:'verified'};
    expect(draftFromBusiness(owner)).not.toHaveProperty('status');
    expect(draftFromBusiness(owner)).not.toHaveProperty('verificationState');
  });
});
