import {it,expect,vi,beforeEach} from 'vitest';
vi.mock('server-only',()=>({}));
vi.mock('../apps/web/src/auth/server',()=>({authOrigin:()=> 'http://localhost:3101',serverAuth:vi.fn()}));
import {trustedMutation,nativeCors,mutationOriginDecision} from '../apps/web/src/auth/request-client';
import {mediaRequestHeaders} from '../apps/web/src/auth/origin-policy.ts';
beforeEach(()=>{vi.stubEnv('NODE_ENV','development');vi.stubEnv('EXPO_WEB_ORIGIN','http://localhost:8183');});
it('retains cookie-origin CSRF protection while permitting explicit native bearer transport',()=>{
 expect(trustedMutation(new Request('http://localhost/api',{headers:{origin:'https://evil.invalid'}}))).toBe(false);
 expect(trustedMutation(new Request('http://localhost/api'))).toBe(false);
 expect(trustedMutation(new Request('http://localhost/api',{headers:{authorization:'Bearer '+ 'x'.repeat(30)}}))).toBe(true);
 expect(trustedMutation(new Request('http://localhost/api',{headers:{origin:'http://localhost:8083',authorization:'Bearer '+ 'x'.repeat(30)}}))).toBe(true);
 expect(trustedMutation(new Request('http://localhost/api',{headers:{origin:'https://evil.invalid',authorization:'Bearer '+ 'x'.repeat(30)}}))).toBe(false);
});
it('never enables credentials or wildcard CORS and rejects an unapproved Expo origin',()=>{expect(nativeCors(new Request('http://localhost',{headers:{origin:'https://evil.invalid'}}))).toEqual({});const headers=nativeCors(new Request('http://localhost',{headers:{origin:'http://localhost:8083'}}));expect(headers['Access-Control-Allow-Origin']).toBe('http://localhost:8083');expect(headers).not.toHaveProperty('Access-Control-Allow-Credentials');});
it('permits native bearer without Origin in production independently of tunnel Host',()=>{
 vi.stubEnv('NODE_ENV','production');
 for(const host of ['127.0.0.1:3183','rotating.app.lhr.life'])expect(mutationOriginDecision(new Request('http://localhost/api',{headers:{Host:host,Authorization:'Bearer '+'x'.repeat(30)}}))).toEqual({allowed:true,reason:'NATIVE_BEARER'});
});
it('keeps exact browser origins and bearer requirements in production',()=>{
 vi.stubEnv('NODE_ENV','production');const headers={Authorization:'Bearer '+'x'.repeat(30)};
 expect(trustedMutation(new Request('http://localhost/api',{headers:{Origin:'http://localhost:3101'}}))).toBe(true);
 expect(trustedMutation(new Request('http://localhost/api',{headers:{...headers,Origin:'http://localhost:8183'}}))).toBe(true);
 expect(trustedMutation(new Request('http://localhost/api',{headers:{Origin:'http://localhost:8183'}}))).toBe(false);
 for(const origin of ['null','https://rotating.app.lhr.life','https://test.trycloudflare.com','http://localhost:8083','https://localhost:8183.evil.invalid'])expect(trustedMutation(new Request('http://localhost/api',{headers:{...headers,Origin:origin}}))).toBe(false);
});
it('never accepts routing or forwarded headers as origin authority',()=>{
 const headers={host:'localhost:3101','x-forwarded-host':'localhost:3101','x-forwarded-proto':'http',forwarded:'host=localhost:3101;proto=http',origin:'https://evil.invalid',authorization:'Bearer '+'x'.repeat(30)};
 expect(mutationOriginDecision(new Request('http://localhost:3101/api',{headers}))).toEqual({allowed:false,reason:'UNTRUSTED_ORIGIN'});
 delete (headers as Partial<typeof headers>).origin;
 delete (headers as Partial<typeof headers>).authorization;
 expect(trustedMutation(new Request('http://localhost:3101/api',{headers}))).toBe(false);
});
it('logs only safe header metadata, never tokens, cookies or URL credentials',()=>{
 const request=new Request('http://localhost/api',{headers:{Authorization:'Bearer '+'sensitive'.repeat(5),Cookie:'session=private',Origin:'https://user:password@evil.invalid/?secret=yes',Host:'127.0.0.1:3183','x-forwarded-host':'bad.invalid, other.invalid'}});
 const result=mediaRequestHeaders(request),text=JSON.stringify(result);
 expect(result).toMatchObject({authorization:'bearer',origin:'invalid',host:'127.0.0.1:3183',forwardedHost:'absent-or-invalid'});
 for(const secret of ['sensitive','password','secret=yes','session=private'])expect(text).not.toContain(secret);
});
