import { describe,expect,it } from 'vitest';
import { authNextPath,parseAuthCallback } from './auth';
import { createSecureSessionStorage } from './secure-session-storage';
describe('authentication boundaries',()=>{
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
