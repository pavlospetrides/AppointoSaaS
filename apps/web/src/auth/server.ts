import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { authAccessSchema } from '@rantelio/contracts';
import type { Database } from '@rantelio/contracts';
import { authNextPath, publicAuthConfig,requireTarget } from '@rantelio/api-client';

export const authOrigin = () => {
 const name=process.env.NEXT_PUBLIC_APP_ENV??'development';
 if(name!=='development'){const origin=requireTarget(name).siteOrigin;if(process.env.NEXT_PUBLIC_SITE_URL!==origin)throw Error('AUTH_ORIGIN_MISMATCH');return origin;}
 return new URL(process.env.NEXT_PUBLIC_SITE_URL??'http://localhost:3000').origin;
};
export async function serverAuth() {
  const config = publicAuthConfig(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,process.env.NEXT_PUBLIC_APP_ENV??'development');
  if (!config) return null;
  const jar = await cookies();
  return createServerClient<Database>(config.url,config.key,{
    cookieOptions:{ httpOnly:true,secure:authOrigin().startsWith('https:'),sameSite:'lax',path:'/' },
    cookies:{ getAll:()=>jar.getAll(),setAll:values=>{ try { for (const { name,value,options } of values) jar.set(name,value,options); } catch { /* Server components cannot write; proxy/route handlers refresh. */ } } },
    global:{ fetch:(input,init)=>fetch(input,{ ...init,cache:'no-store',signal:init?.signal?AbortSignal.any([init.signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000) }) },
  });
}
export async function currentAccess() {
  const client = await serverAuth();
  if (!client) return null;
  const { data:{ user },error } = await client.auth.getUser();
  if (error || !user?.email_confirmed_at) return null;
  const result = await client.rpc('get_my_access');
  const parsed = authAccessSchema.safeParse(result.data);
  return !result.error && parsed.success ? parsed.data : null;
}
export async function requireAccess(next = '/account') {
  const access = await currentAccess();
  if (!access) redirect(`/login?next=${encodeURIComponent(authNextPath(next))}`);
  return access;
}
