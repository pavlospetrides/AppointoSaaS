import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@appointo/contracts', '@appointo/domain', '@appointo/design-tokens', '@appointo/api-client'],
};

export default nextConfig;
