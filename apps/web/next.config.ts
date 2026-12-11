import type { NextConfig } from 'next';
import {verifyEnvironment} from '../../scripts/verify-environment.ts';

if(process.env.VERCEL||process.env.NEXT_PUBLIC_APP_ENV&&process.env.NEXT_PUBLIC_APP_ENV!=='development')verifyEnvironment('web',process.env);

const nextConfig: NextConfig = {
  async headers(){return [{source:'/:path*',headers:[
    {key:'X-Content-Type-Options',value:'nosniff'},
    {key:'X-Frame-Options',value:'DENY'},
    {key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},
    {key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=(self)'},
    ...(process.env.VERCEL?[{key:'Strict-Transport-Security',value:'max-age=31536000'}]:[]),
  ]}];},
  transpilePackages: ['@rantelio/contracts', '@rantelio/domain', '@rantelio/design-tokens', '@rantelio/api-client', '@rantelio/i18n', '@rantelio/preview'],
};

export default nextConfig;
