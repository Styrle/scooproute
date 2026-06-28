import { withSentryConfig } from '@sentry/nextjs';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Required on Next 14 for instrumentation.ts to run (stable in Next 15).
  experimental: {
    instrumentationHook: true,
    // Ably's Node SDK pulls in got/keyv; keep it external so webpack doesn't
    // bundle it server-side (avoids a benign "Critical dependency" warning).
    serverComponentsExternalPackages: ['ably'],
  },
  // Compile shared workspace packages from source (no separate build step).
  transpilePackages: [
    '@scooproute/ui',
    '@scooproute/config',
    '@scooproute/db',
    '@scooproute/logger',
    '@scooproute/maps',
    '@scooproute/redis',
    '@scooproute/realtime',
  ],
};

// Source-map upload is skipped unless SENTRY_AUTH_TOKEN / org / project are set,
// so this is safe to leave on in every environment.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
  widenClientFileUpload: true,
});
