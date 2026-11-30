import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@rantelio/contracts', '@rantelio/domain', '@rantelio/design-tokens', '@rantelio/api-client', '@rantelio/i18n', '@rantelio/preview'],
};

export default nextConfig;
