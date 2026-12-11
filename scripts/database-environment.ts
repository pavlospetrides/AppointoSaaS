/** Explicit offline target verification only. No connection, implicit dotenv loading or deployment. */
import {pathToFileURL} from 'node:url';
import process from 'node:process';
import console from 'node:console';
import {appEnvironment,requireTarget,deploymentTargets} from '../packages/api-client/src/deployment.ts';
import type {DeploymentTargets} from '../packages/api-client/src/deployment.ts';
import {validateDatabaseUrl} from './db-cloud.ts';
export function verifyDatabaseEnvironment(env:Record<string,string|undefined>,targets:DeploymentTargets=deploymentTargets){
 const name=appEnvironment(env.RANTELIO_APP_ENV),target=requireTarget(name,targets),scope=name==='development'?'DEV':name.toUpperCase();
 if(env.RANTELIO_BACKEND_MODE!==(target.backendMode??'isolated'))throw Error('EXPLICIT_DATABASE_BACKEND_MODE_REQUIRED');
 if(env[`SUPABASE_${scope}_URL`]!==`https://${target.projectRef}.supabase.co`)throw Error('DATABASE_API_TARGET_MISMATCH');
 for(const [key,value]of Object.entries(env))if(value&&/^SUPABASE_(DEV|STAGING|PRODUCTION)_/.test(key)&&!key.startsWith(`SUPABASE_${scope}_`))throw Error('CROSS_ENVIRONMENT_DATABASE_CREDENTIAL');
 const raw=env[`SUPABASE_${scope}_DATABASE_URL`];if(!raw)throw Error('DATABASE_URL_REQUIRED');
 validateDatabaseUrl(raw,target.projectRef);
 return {environment:name,projectRef:target.projectRef};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{const result=verifyDatabaseEnvironment(process.env);console.log(`Offline database identity passed: ${result.environment}`);}
 catch{console.error('Database identity blocked; check approved registry and scoped variables. Connection values suppressed.');process.exitCode=1;}
}
