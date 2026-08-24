import Link from 'next/link';
import { MarketingNav } from '@/components/marketing/MarketingNav';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';
import { DemoEntry } from '@/components/demo/DemoEntry';

export const metadata = {
  title: 'ScoopRoute · On-demand ice cream, on your street',
  description:
    'Drop a pin and watch a van approach. ScoopRoute brings vendors to where the demand is.',
};

const FEATURES = [
  {
    title: 'Demand pins, live',
    body: 'Customers drop a pin to signal they want a scoop. Vendors see demand cluster in real time.',
    accent: 'primary',
  },
  {
    title: 'Smart routing',
    body: 'See where the queues are forming and route your van to the sweetest spots first.',
    accent: 'secondary',
  },
  {
    title: 'Paid in-app',
    body: 'Customers pay for their scoops through secure checkout — no fumbling for change at the window.',
    accent: 'primary',
  },
];

export default function HomePage() {
  return (
    <div className="bg-surface">
      <MarketingNav active="home" />

      <main>
        <section className="bg-sprinkle">
          <div className="mx-auto max-w-5xl px-margin-mobile py-20 text-center md:px-margin-desktop">
            <h1 className="mx-auto max-w-3xl font-heading text-headline-lg-mobile font-bold text-on-background md:text-headline-xl">
              Drop a pin. Watch a van approach.
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-body-lg text-on-surface-variant">
              On-demand ice cream that comes to your street — and routing that brings vendors to
              where the demand is.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link
                href="/map"
                className="rounded-full bg-primary px-6 py-3 font-heading font-semibold text-on-primary shadow-ambient transition-shadow hover:shadow-ambient-lg"
              >
                Find ice cream
              </Link>
              <Link
                href="/signup"
                className="rounded-full border border-outline-variant bg-surface px-6 py-3 font-heading font-semibold text-on-surface transition-colors hover:bg-surface-container"
              >
                Start vending
              </Link>
            </div>

            {/* Demo deployments: skip the sign-in dance entirely. */}
            <div className="mx-auto mt-8 max-w-md text-left">
              <DemoEntry />
            </div>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-margin-mobile py-16 md:px-margin-desktop">
          <h2 className="text-center font-heading text-headline-lg-mobile font-bold text-on-surface">
            Two sides, one sweet loop
          </h2>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className={`rounded-3xl bg-surface-container-lowest p-6 shadow-ambient ${
                  f.accent === 'primary' ? 'border-l-4 border-primary-container' : 'border-l-4 border-secondary'
                }`}
              >
                <h3 className="font-heading text-headline-md font-bold text-on-surface">{f.title}</h3>
                <p className="mt-2 text-body-md text-on-surface-variant">{f.body}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-2">
            <Link href="/map" className="rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary">
              <div className="h-full rounded-3xl bg-primary-container/40 p-7 transition-shadow hover:shadow-ambient-lg">
                <p className="text-3xl">🍨</p>
                <h3 className="mt-2 font-heading text-headline-md font-bold text-on-surface">I want ice cream</h3>
                <p className="mt-1 text-body-md text-on-surface-variant">
                  Find vans nearby and request a scoop to your location.
                </p>
              </div>
            </Link>
            <Link href="/signup" className="rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary">
              <div className="h-full rounded-3xl bg-secondary-container/50 p-7 transition-shadow hover:shadow-ambient-lg">
                <p className="text-3xl">🚚</p>
                <h3 className="mt-2 font-heading text-headline-md font-bold text-on-surface">I sell ice cream</h3>
                <p className="mt-1 text-body-md text-on-surface-variant">
                  See where demand is clustering and route your van to it.
                </p>
              </div>
            </Link>
          </div>
        </section>

        <section id="contact" className="scroll-mt-20 bg-surface-container-low">
          <div className="mx-auto max-w-3xl px-margin-mobile py-16 text-center md:px-margin-desktop">
            <h2 className="font-heading text-headline-lg-mobile font-bold text-on-surface">
              Get in touch
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-body-md text-on-surface-variant">
              Questions about routes, pricing, or bringing your fleet on board? We&apos;d love to
              hear from you.
            </p>
            <a
              href="mailto:hello@scooproute.example"
              className="mt-6 inline-flex rounded-full bg-primary px-6 py-3 font-heading font-semibold text-on-primary shadow-ambient transition-shadow hover:shadow-ambient-lg"
            >
              hello@scooproute.example
            </a>
            <p className="mt-6 text-label-md text-on-surface-variant">
              See our{' '}
              <Link href="/pricing" className="text-primary hover:underline">
                pricing plans
              </Link>{' '}
              · <Link href="/styleguide" className="text-primary hover:underline">UI kit</Link>
            </p>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
