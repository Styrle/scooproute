import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Offline · ScoopRoute' };

// Static by design — precached by the service worker and shown when a navigation
// fails with no network. No auth, no data fetching (t55).
export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-md px-margin-mobile py-md text-center">
      <span className="text-6xl" aria-hidden="true">
        🍦
      </span>
      <h1 className="font-heading text-headline-lg-mobile text-on-background">You’re offline</h1>
      <p className="text-body-md text-on-surface-variant">
        We can’t reach the vans right now. Check your connection — the map will pick back up as
        soon as you’re online again.
      </p>
      <a
        href="/map"
        className="rounded-full bg-primary px-5 py-2.5 font-heading text-label-md font-semibold text-on-primary"
      >
        Try again
      </a>
    </main>
  );
}
