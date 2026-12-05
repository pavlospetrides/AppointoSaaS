import {describe,it,expect} from 'vitest';
import {contentSecurityPolicy} from '../apps/web/src/security/headers.ts';
describe('web Content Security Policy',()=>{
 it('requires a nonce for scripts and denies framing, plugins and offsite forms',()=>{
  const csp=contentSecurityPolicy('abcDEF0123456789+/=',false);
  expect(csp).toContain("script-src 'self' 'nonce-abcDEF0123456789+/=' 'strict-dynamic'");
  expect(csp).not.toContain('unsafe-eval');
  expect(csp.match(/script-src[^;]*/)?.[0]).not.toContain('unsafe-inline');
  for(const entry of ["object-src 'none'","base-uri 'none'","frame-ancestors 'none'","form-action 'self'"])expect(csp).toContain(entry);
 });
 it('limits eval to development and refuses header injection',()=>{
  expect(contentSecurityPolicy('validNONCE0123456',true)).toContain("'unsafe-eval'");
  expect(()=>contentSecurityPolicy("x'; script-src *",false)).toThrow('INVALID_NONCE');
 });
});
