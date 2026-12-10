import {publicAuthConfig} from '@rantelio/api-client';
/** Process/configuration health only: no identity, project, secret, version or database data. */
export function healthResponse(env:Record<string,string|undefined>){
 const ready=Boolean(publicAuthConfig(env.NEXT_PUBLIC_SUPABASE_URL,env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,env.NEXT_PUBLIC_APP_ENV??'development'));
 return Response.json({status:ready?'ok':'unavailable',database:'not_checked'},{status:ready?200:503,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
