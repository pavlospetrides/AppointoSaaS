import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {deploymentTargets,requireTarget,validatePublicTarget,safeOperationalEvent} from '../packages/api-client/src/deployment.ts';
import {publicAuthConfig} from '../packages/api-client/src/auth.ts';
import {verifyEnvironment} from './verify-environment.ts';
import {migrationInventory,stagingPlan} from './staging-plan.ts';
import {healthResponse} from '../apps/web/src/operations/health.ts';
import {contentSecurityPolicy} from '../apps/web/src/security/headers.ts';
import {verifyDatabaseEnvironment} from './database-environment.ts';
import {createNotificationHandler} from '../supabase/functions/notification-worker/handler.ts';
import {createAiHandler} from '../supabase/functions/_shared/ai-handler.ts';

const ref='abcdefghijklmnopqrst';
const targets={...deploymentTargets,staging:{projectRef:ref,siteOrigin:'https://staging.rantelio.invalid',appId:'com.rantelio.app.staging',easProjectId:null,scheme:'rantelio-staging'}};
const sharedTargets={...deploymentTargets,staging:{...deploymentTargets.staging,siteOrigin:'https://preview.rantelio.invalid'}};
describe('deployment isolation',()=>{
 it('permits only the explicitly approved development/preview backend pair',()=>{
  expect(requireTarget('staging',sharedTargets).projectRef).toBe('pdraombytacqqseueuvf');
  expect(validatePublicTarget('staging','https://pdraombytacqqseueuvf.supabase.co',sharedTargets)).toBe(true);
  expect(()=>requireTarget('production',{...sharedTargets,production:{...sharedTargets.production,projectRef:'pdraombytacqqseueuvf',siteOrigin:'https://production.rantelio.invalid'}})).toThrow();
  expect(()=>requireTarget('staging',{...sharedTargets,staging:{...sharedTargets.staging,projectRef:ref}})).toThrow();
  expect(()=>requireTarget('staging',{...sharedTargets,staging:{...sharedTargets.staging,siteOrigin:sharedTargets.development.siteOrigin}})).toThrow();
 });
 it('requires explicit shared mode and scoped preview credentials on Vercel Preview',()=>{
  const env={VERCEL:'1',VERCEL_ENV:'preview',NEXT_PUBLIC_APP_ENV:'staging',NEXT_PUBLIC_BACKEND_MODE:'shared-development-preview',NEXT_PUBLIC_SUPABASE_URL:'https://pdraombytacqqseueuvf.supabase.co',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_example',NEXT_PUBLIC_SITE_URL:sharedTargets.staging.siteOrigin!,RANTELIO_AUTH_COOKIE_SECRET:'a'.repeat(64),SUPABASE_STAGING_SECRET_KEY:'sb_secret_example'};
  expect(verifyEnvironment('web',env,sharedTargets)).toBe('staging');
  for(const mode of [undefined,'isolated','auto'])expect(()=>verifyEnvironment('web',{...env,NEXT_PUBLIC_BACKEND_MODE:mode},sharedTargets)).toThrow();
  expect(()=>verifyEnvironment('web',{...env,VERCEL_ENV:'production'},sharedTargets)).toThrow();
  expect(()=>verifyEnvironment('web',{...env,SUPABASE_DEV_SECRET_KEY:'must-not-fallback',SUPABASE_STAGING_SECRET_KEY:undefined},sharedTargets)).toThrow();
 });
 it('validates the shared DSN while denying another project and unscoped credential fallback',()=>{
  const env={RANTELIO_APP_ENV:'staging',RANTELIO_BACKEND_MODE:'shared-development-preview',SUPABASE_STAGING_URL:'https://pdraombytacqqseueuvf.supabase.co',SUPABASE_STAGING_DATABASE_URL:'postgresql://postgres.pdraombytacqqseueuvf:synthetic@aws-1-eu-west-1.pooler.supabase.com:5432/postgres'};
  expect(verifyDatabaseEnvironment(env,sharedTargets).projectRef).toBe('pdraombytacqqseueuvf');
  expect(()=>verifyDatabaseEnvironment({...env,RANTELIO_BACKEND_MODE:undefined},sharedTargets)).toThrow();
  expect(()=>verifyDatabaseEnvironment({...env,SUPABASE_STAGING_DATABASE_URL:env.SUPABASE_STAGING_DATABASE_URL.replace('pdraombytacqqseueuvf',ref)},sharedTargets)).toThrow();
  expect(()=>verifyDatabaseEnvironment({...env,SUPABASE_DEV_DATABASE_URL:env.SUPABASE_STAGING_DATABASE_URL},sharedTargets)).toThrow();
 });
 it('runs real EAS preview/profile values through the shared-backend guard without enabling production',()=>{
  const eas=JSON.parse(readFileSync(new URL('../apps/mobile/eas.json',import.meta.url),'utf8'));
  const project='00000000-0000-4000-8000-000000000001';
  const approved={...sharedTargets,staging:{...sharedTargets.staging,appId:'com.rantelio.app.staging',easProjectId:project}};
  for(const profile of ['preview','testflight']){
   const env={...eas.build.preview.env,...eas.build[profile].env,EAS_BUILD_PROFILE:profile,EXPO_PUBLIC_SUPABASE_URL:'https://pdraombytacqqseueuvf.supabase.co',EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_example',EXPO_PUBLIC_SITE_URL:approved.staging.siteOrigin!,EXPO_PUBLIC_EAS_PROJECT_ID:project};
   expect(verifyEnvironment('mobile',env,approved)).toBe('staging');
   expect(()=>verifyEnvironment('mobile',{...env,EXPO_PUBLIC_BACKEND_MODE:'isolated'},approved)).toThrow();
   expect(()=>verifyEnvironment('mobile',{...env,EAS_BUILD_PROFILE:'production'},approved)).toThrow();
  }
  expect(eas.build.production.env.EXPO_PUBLIC_BACKEND_MODE).toBe('isolated');
 });
 it('keeps development pinned and unprovisioned environments closed',()=>{
  expect(requireTarget('development').projectRef).toBe('pdraombytacqqseueuvf');
  for(const env of ['staging','production','preview','',null])expect(()=>requireTarget(env)).toThrow();
  expect(publicAuthConfig('https://pdraombytacqqseueuvf.supabase.co','sb_publishable_test','staging')).toBeNull();
 });
 it('accepts an explicitly pinned staging target without permitting development fallback',()=>{
  expect(validatePublicTarget('staging',`https://${ref}.supabase.co`,targets)).toBe(true);
  for(const url of ['https://pdraombytacqqseueuvf.supabase.co',`https://${ref}.supabase.co/`,`https://${ref}.supabase.co.evil.invalid`,`http://${ref}.supabase.co`])expect(validatePublicTarget('staging',url,targets)).toBe(false);
 });
 it('rejects duplicate environment identities and invalid origins',()=>{
  expect(()=>requireTarget('staging',{...targets,staging:{...targets.staging,projectRef:deploymentTargets.development.projectRef}})).toThrow();
  expect(()=>requireTarget('staging',{...targets,staging:{...targets.staging,siteOrigin:'http://staging.rantelio.invalid'}})).toThrow();
 });
 it('rejects legacy public JWTs belonging to another project',()=>{
  const jwt=`e30.${Buffer.from(JSON.stringify({role:'anon',ref})).toString('base64url')}.signature`;
  expect(publicAuthConfig('https://pdraombytacqqseueuvf.supabase.co',jwt)).toBeNull();
 });
 it('rejects hosted development, missing environment and cross-provider target choices',()=>{
  for(const env of [{VERCEL:'1'},{VERCEL:'1',NEXT_PUBLIC_APP_ENV:'development'},{VERCEL:'1',VERCEL_ENV:'production',NEXT_PUBLIC_APP_ENV:'staging'}])expect(()=>verifyEnvironment('web',env)).toThrow();
  expect(()=>verifyEnvironment('mobile',{EAS_BUILD_PROFILE:'preview',EXPO_PUBLIC_APP_ENV:'development'})).toThrow();
 });
 it('requires all public values and a server cookie secret for deployable web builds',()=>{
  expect(()=>verifyEnvironment('web',{NEXT_PUBLIC_APP_ENV:'staging'},targets)).toThrow();
  const env={NEXT_PUBLIC_APP_ENV:'staging',NEXT_PUBLIC_BACKEND_MODE:'isolated',NEXT_PUBLIC_SUPABASE_URL:`https://${ref}.supabase.co`,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_example',NEXT_PUBLIC_SITE_URL:targets.staging.siteOrigin,RANTELIO_AUTH_COOKIE_SECRET:'a'.repeat(64),SUPABASE_STAGING_SECRET_KEY:'sb_secret_example',VERCEL:'1',VERCEL_ENV:'preview'};
  expect(verifyEnvironment('web',env,targets)).toBe('staging');
  expect(()=>verifyEnvironment('web',{...env,NEXT_PUBLIC_SITE_URL:'https://evil.invalid'},targets)).toThrow();
  expect(()=>verifyEnvironment('web',{...env,SUPABASE_DEV_SECRET_KEY:'wrong'},targets)).toThrow();
  expect(()=>verifyEnvironment('web',{...env,OPENAI_API_KEY:'forbidden'},targets)).toThrow();
  for(const flag of ['AI_SEARCH_ENABLED','NOTIFICATION_EMAIL_ENABLED','NOTIFICATION_PUSH_ENABLED'])expect(()=>verifyEnvironment('web',{...env,[flag]:'true'},targets)).toThrow();
  expect(()=>verifyEnvironment('web',{...env,EXPO_PUBLIC_PUSH_REGISTRATION_ENABLED:'true'},targets)).toThrow();
  expect(()=>verifyEnvironment('web',{...env,SUPABASE_SERVICE_ROLE_KEY:'unscoped'},targets)).toThrow();
 });
 it('creates only allowlisted operational fields, never error text, paths or identities',()=>{
  const raw={event:'web_request_failed',environment:'staging',requestId:'00000000-0000-4000-8000-000000000001',message:'private@example.invalid',authorization:'secret',durationMs:12};
  expect(safeOperationalEvent(raw)).toEqual({event:'web_request_failed',environment:'staging',requestId:raw.requestId,durationMs:12});
  expect(()=>safeOperationalEvent({...raw,event:'private@example.invalid'})).toThrow();
  expect(()=>safeOperationalEvent({...raw,requestId:'private@example.invalid'})).toThrow();
 });
 it('plans exact migration bytes without provisioning or retargeting the dev runner',()=>{
  const inventory=migrationInventory();expect(inventory).toHaveLength(51);
  expect(new Set(inventory.map(x=>x.version)).size).toBe(51);
  for(const entry of inventory)expect(entry.sha256).toMatch(/^[a-f0-9]{64}$/);
  const plan=stagingPlan();expect(plan.remoteOperations).toBe(false);expect(plan.blocked).toBe(true);
  expect(plan.hazards).toContain('shared-backend-preserved-data-no-reset-or-replay');
  expect(plan.projectRef).toBe('pdraombytacqqseueuvf');expect(plan.deferredPreProduction).toContain('isolated-backup-restoration-rehearsal');
 });
 it('requires an approved preview origin before opening its shared-backend CSP connection',()=>{
  expect(contentSecurityPolicy('validNONCE0123456',false,'staging')).toContain("connect-src 'self';");
  expect(contentSecurityPolicy('validNONCE0123456',false,'staging')).not.toContain('pdraombytacqqseueuvf');
 });
 it('health reports local configuration availability without disclosing configuration or querying data',async()=>{
  const response=healthResponse({NEXT_PUBLIC_APP_ENV:'staging'});
  expect(response.status).toBe(503);expect(response.headers.get('Cache-Control')).toBe('no-store');
  expect(await response.json()).toEqual({status:'unavailable',database:'not_checked'});
  const ready=healthResponse({NEXT_PUBLIC_SUPABASE_URL:'https://pdraombytacqqseueuvf.supabase.co',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_example'});
  expect(ready.status).toBe(200);expect(await ready.json()).toEqual({status:'ok',database:'not_checked'});
 });
 it('checks a database identity before any connection and rejects credential/host overrides',()=>{
  const database={RANTELIO_APP_ENV:'staging',RANTELIO_BACKEND_MODE:'isolated',SUPABASE_STAGING_URL:`https://${ref}.supabase.co`,SUPABASE_STAGING_DATABASE_URL:`postgresql://postgres.${ref}:synthetic@aws-1-eu-west-1.pooler.supabase.com:5432/postgres`};
  expect(verifyDatabaseEnvironment(database,targets).projectRef).toBe(ref);
  for(const raw of [`postgresql://postgres.pdraombytacqqseueuvf:synthetic@aws-1-eu-west-1.pooler.supabase.com:5432/postgres`,database.SUPABASE_STAGING_DATABASE_URL+'?host=evil.invalid',database.SUPABASE_STAGING_DATABASE_URL.replace(':5432',':6543')])expect(()=>verifyDatabaseEnvironment({...database,SUPABASE_STAGING_DATABASE_URL:raw},targets)).toThrow();
  expect(()=>verifyDatabaseEnvironment({...database,SUPABASE_DEV_SECRET_KEY:'wrong'},targets)).toThrow();
 });
 it('requires a deliberately approved reachable origin and matching EAS UUID for a native dev build',()=>{
  const project='00000000-0000-4000-8000-000000000001';
  const nativeTargets={...targets,development:{...targets.development,appId:'com.rantelio.app.dev',easProjectId:project}};
  const env={EAS_BUILD_PROFILE:'development',EXPO_PUBLIC_APP_ENV:'development',EXPO_PUBLIC_BACKEND_MODE:'shared-development-preview',EXPO_PUBLIC_SUPABASE_URL:'https://pdraombytacqqseueuvf.supabase.co',EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_example',EXPO_PUBLIC_SITE_URL:'http://localhost:3000',EXPO_PUBLIC_EAS_PROJECT_ID:project};
  expect(()=>verifyEnvironment('mobile',env,nativeTargets)).toThrow();
  const siteOrigin='http://192.168.1.40:3000';
  expect(verifyEnvironment('mobile',{...env,EXPO_PUBLIC_SITE_URL:siteOrigin},{...nativeTargets,development:{...nativeTargets.development,siteOrigin}})).toBe('development');
  expect(()=>verifyEnvironment('mobile',{...env,EXPO_PUBLIC_SITE_URL:siteOrigin,EXPO_PUBLIC_EAS_PROJECT_ID:'00000000-0000-4000-8000-000000000002'},{...nativeTargets,development:{...nativeTargets.development,siteOrigin}})).toThrow();
 });
 it('rejects production Edge access to the shared backend before any RPC or provider request',async()=>{
  const env={RANTELIO_APP_ENV:'production',SUPABASE_URL:'https://pdraombytacqqseueuvf.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'server-test',SUPABASE_ANON_KEY:'anon-test'};
  let calls=0;
  const worker=createNotificationHandler(env,async()=>{calls++;return [];});
  expect((await worker(new Request('https://worker.invalid',{method:'POST',headers:{apikey:'server-test'},body:'{}'}))).status).toBe(503);
  const ai=createAiHandler(env,{fetcher:async()=>{calls++;return new Response(null,{status:503});}});
  await ai(new Request('https://ai.invalid',{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${'a'.repeat(32)}`},body:JSON.stringify({message:'haircut',locale:'en'})}));
  expect(calls).toBe(0);
 });
});
