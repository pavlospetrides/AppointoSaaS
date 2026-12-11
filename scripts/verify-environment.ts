/** Offline preflight. Reads explicit process variables only; never loads local credentials or contacts providers. */
import {pathToFileURL} from 'node:url';
import process from 'node:process';
import console from 'node:console';
import {appEnvironment,requireTarget,deploymentTargets,validatePublicTarget} from '../packages/api-client/src/deployment.ts';
import type {DeploymentTargets} from '../packages/api-client/src/deployment.ts';
type Values=Record<string,string|undefined>;
export function verifyEnvironment(platform:'web'|'mobile',env:Values,targets:DeploymentTargets=deploymentTargets){
 const prefix=platform==='web'?'NEXT_PUBLIC_':'EXPO_PUBLIC_';
 const name=appEnvironment(env[`${prefix}APP_ENV`]),target=requireTarget(name,targets);
 const localNative=env.RANTELIO_LOCAL_NATIVE_TARGET;
 if(localNative&&(platform!=='mobile'||name!=='development'||!['android','ios-simulator'].includes(localNative)||env.EAS_BUILD||env.EAS_BUILD_PROFILE))throw Error('LOCAL_NATIVE_TARGET_MISMATCH');
 if(env[`${prefix}BACKEND_MODE`]!==(target.backendMode??'isolated'))throw Error('EXPLICIT_BACKEND_MODE_REQUIRED');
 if(env.VERCEL){
  if(platform!=='web'||name==='development'||(env.VERCEL_ENV==='preview'&&name!=='staging')||(env.VERCEL_ENV==='production'&&name!=='production')||!['preview','production'].includes(env.VERCEL_ENV??''))throw Error('HOSTED_ENVIRONMENT_MISMATCH');
 }
 if(env.EAS_BUILD_PROFILE){
  const expected:Record<string,string>={development:'development','android-internal':'development','ios-simulator':'development',preview:'staging',testflight:'staging',production:'production'};
  if(platform!=='mobile'||expected[env.EAS_BUILD_PROFILE]!==name)throw Error('NATIVE_ENVIRONMENT_MISMATCH');
  if(env.EAS_BUILD_PLATFORM&&((env.EAS_BUILD_PROFILE==='android-internal'&&env.EAS_BUILD_PLATFORM!=='android')||(env.EAS_BUILD_PROFILE==='ios-simulator'&&env.EAS_BUILD_PLATFORM!=='ios')))throw Error('NATIVE_PLATFORM_MISMATCH');
 }
 if(!validatePublicTarget(name,env[`${prefix}SUPABASE_URL`],targets)||env[`${prefix}SITE_URL`]!==target.siteOrigin)throw Error('PUBLIC_ENVIRONMENT_MISMATCH');
 // iOS Simulator can reach the Mac host loopback. Physical-device/APK profiles cannot.
 const host=new URL(target.siteOrigin).hostname,simulator=env.EAS_BUILD_PROFILE==='ios-simulator'||localNative==='ios-simulator';
 if(platform==='mobile'&&(host==='0.0.0.0'||!simulator&&['localhost','127.0.0.1','[::1]'].includes(host)))throw Error('DEVICE_REACHABLE_ORIGIN_REQUIRED');
 const key=env[`${prefix}SUPABASE_PUBLISHABLE_KEY`];
 if(!key||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))throw Error('PUBLISHABLE_KEY_REQUIRED');
 for(const [key,value] of Object.entries(env)){
  if(!value)continue;
  if((key.startsWith('NEXT_PUBLIC_')||key.startsWith('EXPO_PUBLIC_'))&&(/SECRET|PASSWORD|ACCESS_TOKEN|SERVICE_ROLE|DATABASE_URL/.test(key)||value.startsWith('sb_secret_')))throw Error('PUBLIC_SECRET_FORBIDDEN');
  if(/OPENAI_API_KEY|RESEND_API_KEY|EXPO_ACCESS_TOKEN|NOTIFICATION_WORKER_KEY/.test(key))throw Error('PROVIDER_CREDENTIAL_FORBIDDEN');
  if(/^(SUPABASE_SECRET_KEY|SUPABASE_SERVICE_ROLE_KEY|SUPABASE_URL|DATABASE_URL)$/.test(key))throw Error('UNSCOPED_CREDENTIAL_FORBIDDEN');
  if(/^(AI_ENABLED|AI_SEARCH_ENABLED|EMAIL_ENABLED|PUSH_ENABLED|NOTIFICATION_EMAIL_ENABLED|NOTIFICATION_PUSH_ENABLED|EXPO_PUBLIC_PUSH_REGISTRATION_ENABLED|DESTRUCTIVE_RETENTION_ENABLED)$/.test(key)&&value!=='false'&&value!=='0')throw Error('FEATURE_ACTIVATION_FORBIDDEN');
  if(/^(SUPABASE_(DEV|STAGING|PRODUCTION)_(SECRET_KEY|DATABASE_URL|ACCESS_TOKEN))$/.test(key)){
   const expected=name==='development'?'DEV':name.toUpperCase();
   if(!key.startsWith(`SUPABASE_${expected}_`)||platform==='mobile')throw Error('CROSS_ENVIRONMENT_CREDENTIAL');
  }
 }
 if(platform==='web'){
  if(!/^[a-f0-9]{64}$/i.test(env.RANTELIO_AUTH_COOKIE_SECRET??''))throw Error('COOKIE_SECRET_REQUIRED');
  const scope=name==='development'?'DEV':name.toUpperCase();
  if(!env[`SUPABASE_${scope}_SECRET_KEY`]?.startsWith('sb_secret_'))throw Error('SCOPED_SERVER_KEY_REQUIRED');
 }else if(localNative){
  if(!target.appId||env.EXPO_PUBLIC_EAS_PROJECT_ID&&env.EXPO_PUBLIC_EAS_PROJECT_ID!==target.easProjectId)throw Error('LOCAL_APP_ID_REQUIRED');
 }else if(!target.appId||!target.easProjectId||env.EXPO_PUBLIC_EAS_PROJECT_ID!==target.easProjectId||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(target.easProjectId))throw Error('APP_ID_AND_EAS_PROJECT_REQUIRED');
 return name;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{const platform=process.argv[2];if(platform!=='web'&&platform!=='mobile')throw Error('PLATFORM_REQUIRED');console.log(`Offline ${platform} preflight passed: ${verifyEnvironment(platform,process.env)}`);}
 catch{console.error('Environment preflight blocked. Check approved targets and scoped variables in docs/STAGING.md; values suppressed.');process.exitCode=1;}
}
