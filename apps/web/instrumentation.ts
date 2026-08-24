/**
 * Next.js instrumentation hook.
 *
 * Deliberately empty on the Cloudflare target. `@sentry/nextjs`'s server SDK is
 * `@sentry/node` + OpenTelemetry, which needs Node internals workerd doesn't
 * provide, and importing it added ~1 MB gzipped to a Worker that only gets 3 MB
 * on the free plan. Server-side reporting is handled by `@sentry/cloudflare` in
 * worker/index.ts instead, and browser errors still come from
 * sentry.client.config.ts.
 *
 * If this app is ever also deployed to a Node host, re-add the runtime-gated
 * `sentry.server.config` / `sentry.edge.config` imports here.
 */
export async function register() {}
