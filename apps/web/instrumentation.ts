/**
 * Next.js instrumentation hook.
 *
 * Deliberately empty on the Cloudflare target. `@sentry/nextjs`'s server SDK is
 * `@sentry/node` + OpenTelemetry, which needs Node internals workerd doesn't
 * provide, and importing it added ~1 MB gzipped to a Worker that only gets 3 MB
 * on the free plan. Server-side reporting is handled by `@sentry/cloudflare` in
 * worker/index.ts instead, and browser errors still come from
 * instrumentation-client.ts.
 *
 * The build logs a warning that `onRequestError` is missing. That is expected
 * and deliberate: the hook only exists in `@sentry/nextjs`, so exporting it
 * would pull the Node SDK back into the Worker. Errors are still captured at
 * the request boundary by `withSentry` in worker/index.ts; what's given up is
 * Sentry's attribution of errors thrown inside nested React Server Components.
 *
 * If this app is ever also deployed to a Node host, re-add the runtime-gated
 * `sentry.server.config` / `sentry.edge.config` imports here.
 */
export async function register() {}
