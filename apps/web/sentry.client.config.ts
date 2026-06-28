import * as Sentry from '@sentry/nextjs';

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: !!dsn,
  tracesSampleRate: 0.1,
  // Keep noise low until we tune sampling for production traffic.
  replaysSessionSampleRate: 0,
  replaysOnErrorSampleRate: 0,
});
