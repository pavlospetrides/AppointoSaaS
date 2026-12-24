import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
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
