import {it,expect,vi,beforeEach} from 'vitest';
vi.mock('server-only',()=>({}));
vi.mock('../apps/web/src/auth/server',()=>({authOrigin:()=> 'http://localhost:3101',serverAuth:vi.fn()}));
import {trustedMutation,nativeCors} from '../apps/web/src/auth/request-client';
beforeEach(()=>{vi.stubEnv('NODE_ENV','development');});
it('retains cookie-origin CSRF protection while permitting explicit native bearer transport',()=>{
 expect(trustedMutation(new Request('http://localhost/api',{headers:{origin:'https://evil.invalid'}}))).toBe(false);
 expect(trustedMutation(new Request('http://localhost/api'))).toBe(false);
 expect(trustedMutation(new Request('http://localhost/api',{headers:{authorization:'Bearer '+ 'x'.repeat(30)}}))).toBe(true);
 expect(trustedMutation(new Request('http://localhost/api',{headers:{origin:'http://localhost:8083',authorization:'Bearer '+ 'x'.repeat(30)}}))).toBe(true);
 expect(trustedMutation(new Request('http://localhost/api',{headers:{origin:'https://evil.invalid',authorization:'Bearer '+ 'x'.repeat(30)}}))).toBe(false);
});
it('never enables credentials or wildcard CORS and rejects an unapproved Expo origin',()=>{expect(nativeCors(new Request('http://localhost',{headers:{origin:'https://evil.invalid'}}))).toEqual({});const headers=nativeCors(new Request('http://localhost',{headers:{origin:'http://localhost:8083'}}));expect(headers['Access-Control-Allow-Origin']).toBe('http://localhost:8083');expect(headers).not.toHaveProperty('Access-Control-Allow-Credentials');});
