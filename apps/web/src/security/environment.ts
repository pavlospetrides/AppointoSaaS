import 'server-only';
import {appEnvironment,requireTarget} from '@rantelio/api-client';
/** No fallback from staging/production to the preserved development credential. */
export function environmentServerKey(){
 const name=appEnvironment(process.env.NEXT_PUBLIC_APP_ENV??'development');
 requireTarget(name);
 return process.env[name==='development'?'SUPABASE_DEV_SECRET_KEY':name==='staging'?'SUPABASE_STAGING_SECRET_KEY':'SUPABASE_PRODUCTION_SECRET_KEY'];
}
