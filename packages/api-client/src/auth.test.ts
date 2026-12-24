import { describe,expect,it } from 'vitest';
import type { AuthAccess,Database } from '@rantelio/contracts';
import type { SupabaseClient } from '@supabase/supabase-js';
import { authNextPath,parseAuthCallback,registrationMetadata,resolvePostAuthDestination,getPostAuthDestination } from './auth';
import { createSecureSessionStorage } from './secure-session-storage';
describe('authentication boundaries',()=>{
  it('preserves bounded native workspace deep links and rejects injected or unsupported routes',()=>{
    const root='/workspace/30000000-0000-4000-8000-000000000099';
    for(const path of [root,`${root}/calendar`,`${root}/edit/profile`,`${root}/appointment/70000000-0000-4000-8000-000000000099`])expect(authNextPath(path)).toBe(path);
    for(const bad of [`${root}\n`,`${root}/unknown`,`${root}?next=//evil.invalid`,`${root}/../account`])expect(authNextPath(bad)).toBe('/account');
  });
  it('reports a temporary identity failure as recoverable rather than expired authentication',async()=>{
    const client={auth:{getUser:async()=>({data:{user:null},error:{status:503}})}} as unknown as SupabaseClient<Database>;
    await expect(getPostAuthDestination(client)).rejects.toThrow('authNetwork');
  });
  it('retains the assistant login destination without accepting conversation or external redirects',()=>{
    expect(authNextPath('/assistant')).toBe('/assistant');
    expect(authNextPath('/assistant?message=private')).toBe('/account');
  });
  it('retains encoded UTC booking intent while rejecting encoded redirect and credential parameters',()=>{
    const path='/booking/fictional-studio/review?staffId=any&date=2026-12-10&startsAt=2026-12-10T10%3A00%3A00Z';
    expect(authNextPath(path)).toBe(path);
    for(const bad of ['/book/%2f%2fevil.invalid','/book/fictional?next=https%3A%2F%2Fevil.invalid','/booking/fictional/review?access_token=secret%00','/booking/fictional/review?startsAt=%5Cevil','/booking/fictional/review?startsAt=%252F%252Fevil'])expect(authNextPath(bad)).toBe('/account');
  });
  it('rejects external redirects and accepts bounded application destinations',()=>{
    for (const value of ['https://evil.invalid','//evil.invalid','/\\evil.invalid','/login','/admin\n']) expect(authNextPath(value)).toBe('/account');
    expect(authNextPath('/dashboard/tenant')).toBe('/dashboard/tenant');
  });
  it('accepts only explicit supported callback types and never implicit tokens',()=>{
    expect(parseAuthCallback('rantelio-dev://auth/callback#token_hash='+'a'.repeat(40)+'&type=signup')).toEqual({ tokenHash:'a'.repeat(40),type:'signup' });
    expect(parseAuthCallback('https://localhost/auth/callback#access_token=secret')).toBeNull();
    expect(parseAuthCallback('https://localhost/other#token_hash='+'a'.repeat(40)+'&type=recovery')).toBeNull();
  });
  it('accepts recovery on the native callback and rejects untrusted or malformed callback URLs',()=>{
    const tokenHash='b'.repeat(40);
    expect(parseAuthCallback(`rantelio-dev://auth/callback#token_hash=${tokenHash}&type=recovery`)).toEqual({tokenHash,type:'recovery'});
    for (const url of ['invalid URL',`rantelio-dev://evil/callback#token_hash=${tokenHash}&type=recovery`,`rantelio-dev://auth/callback#token_hash=${tokenHash}&type=admin`,'rantelio-dev://auth/callback#access_token=secret&refresh_token=secret']) expect(parseAuthCallback(url)).toBeNull();
  });
  it('persists large Unicode sessions across adapter recreation and fully removes both buffers',async()=>{
    const values = new Map<string,string>(); const kv={ get:async(k:string)=>values.get(k)??null,set:async(k:string,v:string)=>{ expect(new TextEncoder().encode(v).byteLength).toBeLessThan(2048);values.set(k,v); },remove:async(k:string)=>{values.delete(k);} };
    const value=JSON.stringify({ token:'x'.repeat(6000),name:'Ελένη 🌿'.repeat(100) });
    await createSecureSessionStorage(kv).setItem('session',value);
    const restored=createSecureSessionStorage(kv);expect(await restored.getItem('session')).toBe(value);
    await restored.setItem('session','updated');expect(await restored.getItem('session')).toBe('updated');
    await restored.removeItem('session');expect(values.size).toBe(0);
  });
  it('preserves the prior committed session after a partial native write failure',async()=>{
    const values=new Map<string,string>();let fail=false;
    const kv={get:async(k:string)=>values.get(k)??null,set:async(k:string,v:string)=>{if(fail&&k.endsWith('.b.1'))throw Error('native failure');values.set(k,v);},remove:async(k:string)=>{values.delete(k);}};
    const storage=createSecureSessionStorage(kv,'failure-test');await storage.setItem('session','prior');fail=true;
    await expect(storage.setItem('session','x'.repeat(1000))).rejects.toThrow('persistence failed');
    expect(await storage.getItem('session')).toBe('prior');
  });
  it('serializes refresh writes and fails closed on incomplete/corrupt manifests',async()=>{
    const values=new Map<string,string>();const kv={get:async(k:string)=>values.get(k)??null,set:async(k:string,v:string)=>{values.set(k,v);},remove:async(k:string)=>{values.delete(k);}};
    const storage=createSecureSessionStorage(kv,'parallel-test');await Promise.all([storage.setItem('session','first'),storage.setItem('session','second')]);
    expect(await storage.getItem('session')).toBe('second');values.delete('parallel-test.session.b.0');expect(await storage.getItem('session')).toBeNull();
  });
});

const actor='10000000-0000-4000-8000-000000000003',business='30000000-0000-4000-8000-000000000001';
const customer:AuthAccess={profile:{id:actor,displayName:'Fictional professional',locale:'en'},memberships:[],platformAdmin:false};
const owner:AuthAccess={...customer,memberships:[{businessId:business,businessName:'Fictional business',role:'owner'}]};
describe('professional signup and post-authentication destination',()=>{
  it('persists professional intent in registration metadata without granting a role',()=>{
    expect(registrationMetadata('professional','  Fictional professional  ','el')).toEqual({display_name:'Fictional professional',locale:'el',onboarding_intent:'professional'});
    expect(registrationMetadata('customer','Fictional customer','en').onboarding_intent).toBe('customer');
    expect(()=>registrationMetadata('owner','Fictional owner','en')).toThrow('authInvalid');
    expect(()=>registrationMetadata('professional','','en')).toThrow('authInvalid');
  });
  it('sends a verified professional without membership to setup, retaining customer behavior',()=>{
    expect(resolvePostAuthDestination({access:customer,expectedActorId:actor,professionalIntent:true})).toBe('/onboarding');
    expect(resolvePostAuthDestination({access:customer,expectedActorId:actor,professionalIntent:false})).toBe('/');
  });
  it('resumes only the authorized owner draft and sends completed owners to the business hub',()=>{
    expect(resolvePostAuthDestination({access:owner,expectedActorId:actor,ownerBusinesses:[{id:business,status:'draft'}]})).toBe(`/onboarding?businessId=${business}`);
    for(const status of ['pending','published','suspended'] as const)expect(resolvePostAuthDestination({access:owner,expectedActorId:actor,ownerBusinesses:[{id:business,status}]})).toBe('/business-hub');
    expect(()=>resolvePostAuthDestination({access:owner,expectedActorId:actor,ownerBusinesses:[]})).toThrow('authNetwork');
  });
  it('preserves actual invited staff/manager roles and lets multiple-business members choose',()=>{
    for(const role of ['staff','manager'] as const)expect(resolvePostAuthDestination({access:{...owner,memberships:[{...owner.memberships[0]!,role}]},expectedActorId:actor,professionalIntent:true})).toBe('/business-hub');
    expect(resolvePostAuthDestination({access:{...owner,memberships:[...owner.memberships,{businessId:'30000000-0000-4000-8000-000000000002',businessName:'Second business',role:'owner'}]},expectedActorId:actor})).toBe('/business-hub');
  });
  it('gives recovery precedence and keeps explicit booking/invitation returns ahead of setup',()=>{
    expect(resolvePostAuthDestination({access:owner,expectedActorId:actor,recovery:true,next:'/book/fictional-studio'})).toBe('/auth/update-password');
    for(const next of ['/book/fictional-studio','/invitations/accept?token=abc','/privacy','/assistant'])expect(resolvePostAuthDestination({access:owner,expectedActorId:actor,next})).toBe(next);
    expect(resolvePostAuthDestination({access:customer,expectedActorId:actor,professionalIntent:true,next:'/account'})).toBe('/onboarding');
    expect(resolvePostAuthDestination({access:customer,expectedActorId:actor,professionalIntent:true,next:'https://evil.invalid'})).toBe('/onboarding');
  });
  it('never routes using unresolved or another actor access',()=>{
    expect(()=>resolvePostAuthDestination({access:null,expectedActorId:actor,professionalIntent:true})).toThrow('authNetwork');
    expect(()=>resolvePostAuthDestination({access:customer,expectedActorId:'10000000-0000-4000-8000-000000000004',next:'/book/fictional'})).toThrow('authSessionExpired');
    expect(authNextPath('/business-hub')).toBe('/business-hub');
    expect(authNextPath('/business-hub/forged')).toBe('/account');
  });
  function client({access=customer,intent='professional',failAccess=false,changeActor=false}:{access?:AuthAccess;intent?:string;failAccess?:boolean;changeActor?:boolean}={}){
    let reads=0;
    return {auth:{getUser:async()=>({data:{user:{id:changeActor&&++reads>1?'10000000-0000-4000-8000-000000000004':actor,email_confirmed_at:'2026-12-01',user_metadata:{onboarding_intent:intent}}},error:null})},rpc:async(name:string)=>name==='get_my_access'?{data:failAccess?null:access,error:failAccess?{code:'network'}:null}:{data:{id:business,status:'draft'},error:null}} as unknown as SupabaseClient<Database>;
  }
  it('uses restored verified metadata and fresh membership records after later login',async()=>{
    expect(await getPostAuthDestination(client(),{expectedActorId:actor})).toBe('/onboarding');
    expect(await getPostAuthDestination(client({access:owner}),{expectedActorId:actor})).toBe(`/onboarding?businessId=${business}`);
  });
  it('does not redirect after an access failure or an actor change during resolution',async()=>{
    await expect(getPostAuthDestination(client({failAccess:true}),{expectedActorId:actor})).rejects.toThrow('authNetwork');
    await expect(getPostAuthDestination(client({changeActor:true}),{expectedActorId:actor})).rejects.toThrow('authSessionExpired');
  });
});


describe('saved authenticated mode',()=>{
 it('opens Home for customers even with owner memberships',()=>{
  expect(resolvePostAuthDestination({access:owner,expectedActorId:actor,mode:'customer'})).toBe('/');
  expect(resolvePostAuthDestination({access:customer,expectedActorId:actor})).toBe('/');
 });
 it('preserves explicit setup, booking, invitation and recovery intent over customer mode',()=>{
  for(const next of ['/onboarding','/book/fictional','/invitations/accept?token=abc'])expect(resolvePostAuthDestination({access:owner,expectedActorId:actor,mode:'customer',next})).toBe(next);
  expect(resolvePostAuthDestination({access:owner,expectedActorId:actor,mode:'customer',recovery:true})).toBe('/auth/update-password');
 });
 it('business mode opens the selector when no memberships remain',()=>{
  expect(resolvePostAuthDestination({access:customer,expectedActorId:actor,mode:'business'})).toBe('/business-hub');
 });
});
