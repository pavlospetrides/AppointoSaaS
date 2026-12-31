import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { publicAuthConfig } from '@rantelio/api-client';
import {contentSecurityPolicy} from './src/security/headers';

export async function proxy(request:NextRequest) {
  if((process.env.NEXT_PUBLIC_APP_ENV??'development')!=='development'&&(request.nextUrl.searchParams.get('preview')==='synthetic'||request.nextUrl.pathname.startsWith('/preview/')||request.nextUrl.pathname==='/dashboard/demo'))return new NextResponse('Not found',{status:404,headers:{'Cache-Control':'no-store'}});
  const nonce=Buffer.from(crypto.randomUUID()).toString('base64');
  const csp=contentSecurityPolicy(nonce,process.env.NODE_ENV==='development',process.env.NEXT_PUBLIC_APP_ENV??'development');
  const next=()=>{
    const requestHeaders=new Headers(request.headers);
    requestHeaders.set('x-nonce',nonce);requestHeaders.set('Content-Security-Policy',csp);
    const value=NextResponse.next({request:{headers:requestHeaders}});
    value.headers.set('Content-Security-Policy',csp);
    value.headers.set('Cache-Control','private, no-store');
    return value;
  };
  let response = next();
  const config = publicAuthConfig(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,process.env.NEXT_PUBLIC_APP_ENV??'development');
  if (!config) return response;
  const client = createServerClient(config.url,config.key,{
    cookieOptions:{ httpOnly:true,secure:request.nextUrl.protocol === 'https:',sameSite:'lax',path:'/' },
    cookies:{ getAll:()=>request.cookies.getAll(),setAll:values=>{
      for (const { name,value } of values) request.cookies.set(name,value);
      response = next();
      for (const { name,value,options } of values) response.cookies.set(name,value,options);
    } },
  });
  // This refreshes cookies only. Every protected page/RPC separately validates the live user and membership.
  await client.auth.getUser();
  response.headers.set('Cache-Control','private, no-store');
  return response;
}
export const config = { matcher:['/((?!api/|_next/static|_next/image|favicon.ico).*)'] };
