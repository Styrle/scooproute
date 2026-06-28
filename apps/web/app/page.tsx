import Link from 'next/link';
import { Card, CardTitle, CardDescription } from '@scooproute/ui';

export default function HomePage() {
  return (
    <main className="bg-sprinkle mx-auto flex min-h-dvh max-w-5xl flex-col justify-center gap-lg px-margin-mobile py-lg md:px-margin-desktop">
      <header className="text-center">
        <p className="text-label-md uppercase tracking-wide text-primary">ScoopRoute</p>
        <h1 className="mt-2 font-heading text-headline-lg-mobile text-on-background md:text-headline-xl">
          Drop a pin. Watch a van approach.
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-body-lg text-on-surface-variant">
          On-demand ice cream that comes to your street — and routing that brings vendors to where
          the demand is.
        </p>
      </header>

      <div className="grid gap-md md:grid-cols-2">
        <Link href="/map" className="rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 focus-visible:ring-offset-background">
          <Card accent="strawberry" className="h-full transition-shadow hover:shadow-ambient-lg">
            <CardTitle>I want ice cream</CardTitle>
            <CardDescription>
              Find vans nearby and request a scoop to your location.
            </CardDescription>
          </Card>
        </Link>

        <Link href="/vendor/dashboard" className="rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 focus-visible:ring-offset-background">
          <Card accent="mint" className="h-full transition-shadow hover:shadow-ambient-lg">
            <CardTitle>I sell ice cream</CardTitle>
            <CardDescription>
              See where demand is clustering and route your van to it.
            </CardDescription>
          </Card>
        </Link>
      </div>

      <p className="text-center text-label-md text-on-surface-variant">
        Scaffold preview · <Link href="/styleguide" className="text-primary underline">View the UI kit</Link>
      </p>
    </main>
  );
}
