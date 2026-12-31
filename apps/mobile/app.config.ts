import type {ConfigContext,ExpoConfig} from 'expo/config';
import {appEnvironment,deploymentTargets,requireTarget} from '../../packages/api-client/src/deployment.ts';
import {verifyEnvironment} from '../../scripts/verify-environment.ts';
export default ({config}:ConfigContext):ExpoConfig=>{
 const environment=appEnvironment(process.env.EXPO_PUBLIC_APP_ENV??'development');
 const target=deploymentTargets[environment];
 if((process.env.EAS_BUILD||process.env.RANTELIO_RELEASE_BUILD==='1')&&!process.env.EAS_BUILD_PROFILE&&!process.env.RANTELIO_LOCAL_NATIVE_TARGET)throw Error('EXPLICIT_NATIVE_PROFILE_REQUIRED');
 // Local synthetic exports remain possible. Every EAS build requires approved identities.
 if(process.env.EAS_BUILD_PROFILE||process.env.RANTELIO_LOCAL_NATIVE_TARGET||environment!=='development'){
  requireTarget(environment);verifyEnvironment('mobile',process.env);
 }
 const projectId=process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
 if(projectId&&!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(projectId))throw Error('Invalid Expo project ID');
 return {...config,name:environment==='production'?'Rantelio':environment==='staging'?'Rantelio Staging':'Rantelio Dev',slug:config.slug??'rantelio',scheme:target.scheme,
  updates:{...config.updates,enabled:false},
  ios:{...config.ios,...(target.appId?{bundleIdentifier:target.appId}:{})},
  android:{...config.android,...(target.appId?{package:target.appId}:{})},
  extra:{...config.extra,environment,...(projectId?{eas:{projectId}}:{})}};
};
