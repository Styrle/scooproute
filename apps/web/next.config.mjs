import { withSentryConfig } from '@sentry/nextjs';
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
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
  // NB: no `serverExternalPackages` here. Workers have no node_modules at
  // runtime, so every server dependency (ably included) must be bundled into
  // the Worker — externalising one would make it unresolvable in production.
};

// Lets `next dev` see the Worker bindings/vars declared in wrangler.jsonc, so
// local dev and the deployed Worker read the same configuration.
initOpenNextCloudflareForDev();

// Source-map upload is skipped unless SENTRY_AUTH_TOKEN / org / project are set,
// so this is safe to leave on in every environment.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
  widenClientFileUpload: true,
});
