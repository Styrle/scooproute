'use client';

import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';
import { Button } from '@scooproute/ui';
import './globals.css';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-dvh bg-background font-sans text-on-background antialiased">
        <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-md px-margin-mobile text-center">
          <h1 className="font-heading text-headline-lg text-on-background">A scoop slipped off the cone</h1>
          <p className="text-body-md text-on-surface-variant">
            Something went wrong on our end. Try again — if it keeps happening, it&apos;s been logged
            for us to look into.
          </p>
          <Button onClick={() => reset()} size="lg">
            Try again
          </Button>
        </main>
      </body>
    </html>
  );
}
