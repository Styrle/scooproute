/**
 * Next.js instrumentation hook — loads the right Sentry config per runtime.
 * Sentry stays disabled (a no-op) until SENTRY_DSN / NEXT_PUBLIC_SENTRY_DSN are set.
 * (When we move to Next 15, also export `onRequestError = Sentry.captureRequestError`.)
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./sentry.server.config');
  }
  if (process.env.NEXT_RUNTIME === 'edge') {
    await import('./sentry.edge.config');
  }
}
