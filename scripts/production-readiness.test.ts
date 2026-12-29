import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {deploymentTargets,requireTarget} from '../packages/api-client/src/deployment.ts';
import {verifyEnvironment} from './verify-environment.ts';
import {publicAuthConfig} from '../packages/api-client/src/auth.ts';
import {healthResponse} from '../apps/web/src/operations/health.ts';
import {contentSecurityPolicy} from '../apps/web/src/security/headers.ts';

const ref='abcdefghijklmnopqrst';
const targets={...deploymentTargets,staging:{projectRef:ref,siteOrigin:'https://staging.rantelio.invalid',appId:'com.rantelio.fixture.staging',easProjectId:'00000000-0000-4000-8000-000000000001',scheme:'rantelio-staging',backendMode:'isolated' as const}};
const web={NEXT_PUBLIC_MEDIA_RECOVERY_REQUIRED:'true',NEXT_PUBLIC_APP_ENV:'staging',NEXT_PUBLIC_BACKEND_MODE:'isolated',NEXT_PUBLIC_SUPABASE_URL:`https://${ref}.supabase.co`,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture',NEXT_PUBLIC_SITE_URL:targets.staging.siteOrigin,RANTELIO_AUTH_COOKIE_SECRET:'a'.repeat(64),SUPABASE_STAGING_SECRET_KEY:'sb_secret_fixture'};
describe('production release gates',()=>{
 it('fails closed until real staging/production identities are reviewed, without development fallback',()=>{
  for(const name of ['staging','production'])expect(()=>requireTarget(name)).toThrow('ENVIRONMENT_NOT_PROVISIONED');
  expect(publicAuthConfig('https://pdraombytacqqseueuvf.supabase.co','sb_publishable_fixture','production')).toBeNull();
  expect(requireTarget('staging',targets).projectRef).toBe(ref);
 });
 it('requires distinct projects and permanent HTTPS origins',()=>{
  for(const siteOrigin of ['http://staging.rantelio.invalid','https://fixture.trycloudflare.com','https://fixture.app.lhr.life','https://fixture.run.pinggy-free.link','https://192.168.2.16','https://localhost','https://0.0.0.0','https://169.254.169.254','https://[fd00::1]','https://[fe80::1]','https://[::]','https://api.localhost','https://*.example.invalid','https://bad_label.invalid'])expect(()=>requireTarget('staging',{...targets,staging:{...targets.staging,siteOrigin}})).toThrow();
  expect(()=>requireTarget('staging',{...targets,staging:{...targets.staging,projectRef:deploymentTargets.development.projectRef}})).toThrow();
 });
 it('accepts a scoped server configuration, rejects cross-environment secrets and development discovery',()=>{
  expect(verifyEnvironment('web',web,targets)).toBe('staging');
  for(const extra of [{SUPABASE_DEV_SECRET_KEY:'sb_secret_fixture'},{SUPABASE_SECRET_KEY:'sb_secret_fixture'},{EXPO_PUBLIC_MEDIA_DISCOVERY:'1'},{EXPO_WEB_ORIGIN:'*'},{EXPO_WEB_ORIGIN:'https://unapproved.invalid'},{NEXT_PUBLIC_SERVICE_ROLE:'secret'},{NEXT_PUBLIC_SITE_URL:'https://wrong.invalid'}])expect(()=>verifyEnvironment('web',{...web,...extra},targets)).toThrow();
  expect(()=>verifyEnvironment('web',{NEXT_PUBLIC_APP_ENV:'development',RANTELIO_DEPLOYMENT:'1'})).toThrow('DEVELOPMENT_DEPLOYMENT_FORBIDDEN');
 });
 it('blocks the default serverless upload body limit and unknown hosted environments',()=>{
  expect(()=>verifyEnvironment('web',{...web,VERCEL:'1',VERCEL_ENV:'preview'},targets)).toThrow('MEDIA_HOST_BODY_LIMIT_UNSUPPORTED');
  expect(verifyEnvironment('web',{...web,VERCEL:'1',VERCEL_ENV:'preview',VERCEL_SUPPORT_LARGE_REQUEST_BODY:'1'},targets)).toBe('staging');
 });
 it('requires approved app identity, correct EAS profile and explicit disabled providers',()=>{
  const mobile={EXPO_PUBLIC_MEDIA_RECOVERY_REQUIRED:'true',EXPO_PUBLIC_APP_ENV:'staging',EXPO_PUBLIC_BACKEND_MODE:'isolated',EXPO_PUBLIC_SUPABASE_URL:web.NEXT_PUBLIC_SUPABASE_URL,EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:web.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,EXPO_PUBLIC_SITE_URL:targets.staging.siteOrigin,EXPO_PUBLIC_EAS_PROJECT_ID:targets.staging.easProjectId,EAS_BUILD_PROFILE:'preview',EAS_BUILD_PLATFORM:'ios',EXPO_PUBLIC_PUSH_REGISTRATION_ENABLED:'false'};
  expect(verifyEnvironment('mobile',mobile,targets)).toBe('staging');
  for(const extra of [{EAS_BUILD_PROFILE:'production'},{EXPO_PUBLIC_EAS_PROJECT_ID:'unknown'},{SUPABASE_STAGING_SECRET_KEY:'sb_secret_fixture'},{EXPO_PUBLIC_PUSH_REGISTRATION_ENABLED:'true'}])expect(()=>verifyEnvironment('mobile',{...mobile,...extra},targets)).toThrow();
 });
 it('health does not pretend to check the database or expose configuration',async()=>{
  const response=healthResponse({NEXT_PUBLIC_APP_ENV:'production',NEXT_PUBLIC_SUPABASE_URL:'https://pdraombytacqqseueuvf.supabase.co',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture'});
  expect(response.status).toBe(503);expect(await response.json()).toEqual({status:'unavailable',database:'not_checked'});
  expect(contentSecurityPolicy('a'.repeat(24),false,'production')).not.toContain('pdraombytacqqseueuvf');
 });
});

it('keeps Git-triggered deployments disabled at both supported project roots',()=>{
 for(const path of ['vercel.json','apps/web/vercel.json'])expect(JSON.parse(readFileSync(path,'utf8')).git.deploymentEnabled).toBe(false);
});
