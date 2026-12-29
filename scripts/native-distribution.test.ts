import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {verifyEnvironment} from './verify-environment.ts';
import {deploymentTargets} from '../packages/api-client/src/deployment.ts';

const eas=JSON.parse(readFileSync(new URL('../apps/mobile/eas.json',import.meta.url),'utf8'));
const project='00000000-0000-4000-8000-000000000001';
const target={...deploymentTargets.development,appId:'com.rantelio.app.dev',easProjectId:project};
function profile(name:string){const selected=eas.build[name];expect(selected).toBeDefined();return {...eas.build[selected.extends],...selected,env:{...eas.build[selected.extends]?.env,...selected.env},android:{...eas.build[selected.extends]?.android,...selected.android},ios:{...eas.build[selected.extends]?.ios,...selected.ios}};}
function values(name:string,siteOrigin:string,os:string){return {...profile(name).env,EAS_BUILD_PROFILE:name,EAS_BUILD_PLATFORM:os,EXPO_PUBLIC_SITE_URL:siteOrigin,EXPO_PUBLIC_SUPABASE_URL:'https://pdraombytacqqseueuvf.supabase.co',EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture',EXPO_PUBLIC_EAS_PROJECT_ID:project};}
describe('no-purchase native distribution preparation',()=>{
 it('prepares an internal standalone Android APK without a Play submission',()=>{
  const selected=profile('android-internal'),siteOrigin='http://192.168.1.40:3000';
  expect(selected.distribution).toBe('internal');expect(selected.android.buildType).toBe('apk');expect(selected.developmentClient).not.toBe(true);
  expect(eas.submit?.['android-internal']).toBeUndefined();expect(selected.env.EXPO_PUBLIC_PUSH_REGISTRATION_ENABLED).toBe('false');
  const targets={...deploymentTargets,development:{...target,siteOrigin}};
  expect(verifyEnvironment('mobile',values('android-internal',siteOrigin,'android'),targets)).toBe('development');
  expect(()=>verifyEnvironment('mobile',values('android-internal',siteOrigin,'ios'),targets)).toThrow();
  expect(()=>verifyEnvironment('mobile',values('android-internal','http://localhost:3000','android'),{...deploymentTargets,development:target})).toThrow();
 });
 it('prepares an unsigned iOS Simulator profile with host-loopback access, never a device IPA',()=>{
  const selected=profile('ios-simulator');expect(selected.ios.simulator).toBe(true);expect(selected.distribution).toBe('internal');
  expect(eas.submit?.['ios-simulator']).toBeUndefined();
  const targets={...deploymentTargets,development:target};
  expect(verifyEnvironment('mobile',values('ios-simulator','http://localhost:3000','ios'),targets)).toBe('development');
  expect(()=>verifyEnvironment('mobile',values('ios-simulator','http://localhost:3000','android'),targets)).toThrow();
  expect(()=>verifyEnvironment('mobile',{...values('ios-simulator','http://localhost:3000','ios'),EXPO_PUBLIC_SUPABASE_URL:'https://other.invalid'},targets)).toThrow();
 });
 it('allows explicit local native preparation without inventing an EAS project, with no cloud or production bypass',()=>{
  const siteOrigin='http://192.168.1.40:3000',targets={...deploymentTargets,development:{...target,easProjectId:null,siteOrigin}};
  const env={EXPO_PUBLIC_APP_ENV:'development',EXPO_PUBLIC_BACKEND_MODE:'shared-development-preview',EXPO_PUBLIC_SUPABASE_URL:'https://pdraombytacqqseueuvf.supabase.co',EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture',EXPO_PUBLIC_SITE_URL:siteOrigin,RANTELIO_LOCAL_NATIVE_TARGET:'android'};
  expect(verifyEnvironment('mobile',env,targets)).toBe('development');
  for(const extra of [{EAS_BUILD:'true'},{EAS_BUILD_PROFILE:'android-internal'},{EXPO_PUBLIC_APP_ENV:'production'},{RANTELIO_LOCAL_NATIVE_TARGET:'unknown'},{EXPO_PUBLIC_EAS_PROJECT_ID:project}])expect(()=>verifyEnvironment('mobile',{...env,...extra},targets)).toThrow();
  expect(verifyEnvironment('mobile',{...env,RANTELIO_LOCAL_NATIVE_TARGET:'ios-simulator',EXPO_PUBLIC_SITE_URL:'http://localhost:3000'},{...targets,development:{...targets.development,siteOrigin:'http://localhost:3000'}})).toBe('development');
  expect(()=>verifyEnvironment('mobile',env,{...targets,development:{...targets.development,appId:null}})).toThrow();
 });
});
