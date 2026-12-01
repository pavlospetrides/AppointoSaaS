import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { publicAuthConfig } from '@rantelio/api-client';

export async function proxy(request:NextRequest) {
  let response = NextResponse.next({ request });
  const config = publicAuthConfig(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  if (!config) return response;
  const client = createServerClient(config.url,config.key,{
    cookieOptions:{ httpOnly:true,secure:request.nextUrl.protocol === 'https:',sameSite:'lax',path:'/' },
    cookies:{ getAll:()=>request.cookies.getAll(),setAll:values=>{
      for (const { name,value } of values) request.cookies.set(name,value);
      response = NextResponse.next({ request });
      for (const { name,value,options } of values) response.cookies.set(name,value,options);
    } },
  });
  // This refreshes cookies only. Every protected page/RPC separately validates the live user and membership.
  await client.auth.getUser();
  response.headers.set('Cache-Control','private, no-store');
  return response;
}
export const config = { matcher:['/account/:path*','/dashboard/:path*','/admin/:path*','/onboarding/:path*','/auth/:path*','/invitations/:path*'] };
