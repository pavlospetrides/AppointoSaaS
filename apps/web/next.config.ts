import type { NextConfig } from 'next';
import {verifyEnvironment} from '../../scripts/verify-environment.ts';
import {resolve} from 'node:path';

if(process.env.VERCEL||process.env.RANTELIO_DEPLOYMENT==='1'||process.env.NEXT_PUBLIC_APP_ENV&&process.env.NEXT_PUBLIC_APP_ENV!=='development')verifyEnvironment('web',process.env);

const nextConfig: NextConfig = {
  ...(process.env.RANTELIO_STANDALONE==='1'?{output:'standalone' as const,outputFileTracingRoot:resolve(process.cwd(),'../..')}:{}),
  distDir:process.env.RANTELIO_IPHONE_API==='1'?'.next-iphone':'.next',
  async headers(){return [{source:'/:path*',headers:[
    {key:'X-Content-Type-Options',value:'nosniff'},
    {key:'X-Frame-Options',value:'DENY'},
    {key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},
    {key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=(self)'},
  ]}];},
  transpilePackages: ['@rantelio/contracts', '@rantelio/domain', '@rantelio/design-tokens', '@rantelio/api-client', '@rantelio/i18n', '@rantelio/preview'],
};

export default nextConfig;
