import * as Sentry from '@sentry/nextjs';

/**
 * Browser-side Sentry. This is the Next 15 file convention — it replaced
 * `sentry.client.config.ts`, which still works but is deprecated and stops
 * working under Turbopack.
 *
 * Importing `@sentry/nextjs` is fine here: this file only ever ends up in the
 * client bundle. The server side runs `@sentry/cloudflare` from
 * worker/index.ts instead, because `@sentry/nextjs`'s server SDK cannot run on
 * workerd. See docs/DEPLOY_CLOUDFLARE.md.
 */
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: !!dsn,
  tracesSampleRate: 0.1,
  // Keep noise low until we tune sampling for production traffic.
  replaysSessionSampleRate: 0,
  replaysOnErrorSampleRate: 0,
});

/** Lets Sentry tie spans to App Router client-side navigations. */
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
