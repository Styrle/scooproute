import Link from 'next/link';
import type { Metadata } from 'next';
import { MarketingNav } from '@/components/marketing/MarketingNav';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';
import { FaqAccordion } from '@/components/marketing/FaqAccordion';
import { PRICING_TIERS, PRICING_FAQ, type PricingTier } from '@/lib/pricing';

export const metadata: Metadata = {
  title: 'Pricing · ScoopRoute',
  description: 'Simple, transparent pricing to grow your vending business from a single cart to a frozen empire.',
};

function Check() {
  return (
    <svg viewBox="0 0 24 24" className="mt-0.5 h-5 w-5 shrink-0 text-secondary" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
      <path d="m8.5 12 2.3 2.3 4.7-4.7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function TierCard({ tier }: { tier: PricingTier }) {
  if (tier.featured) {
    return (
      <div className="relative flex flex-col rounded-3xl bg-primary p-6 text-on-primary shadow-ambient-lg md:-mt-4 md:mb-0">
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-secondary-container px-4 py-1 text-label-sm font-bold text-on-secondary-container">
          MOST POPULAR
        </span>
        <span className="mb-3 inline-flex w-fit rounded-full bg-on-primary/15 px-3 py-1 text-label-sm font-semibold">
          {tier.badge}
        </span>
        <h3 className="font-heading text-headline-md font-bold">{tier.name}</h3>
        <p className="mt-1 text-body-md text-on-primary/85">{tier.blurb}</p>
        <p className="mt-5 font-heading text-headline-xl font-bold leading-none">
          {tier.price}
          <span className="text-body-md font-normal text-on-primary/80"> {tier.period}</span>
        </p>
        <ul className="mt-6 flex flex-1 flex-col gap-3">
          {tier.features.map((f) => (
            <li key={f} className="flex items-start gap-2.5 text-body-md">
              <svg viewBox="0 0 24 24" className="mt-0.5 h-5 w-5 shrink-0 text-secondary-container" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
                <path d="m8.5 12 2.3 2.3 4.7-4.7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {f}
            </li>
          ))}
        </ul>
        <Link
          href={tier.cta.href}
          className="mt-7 inline-flex items-center justify-center rounded-full bg-surface px-6 py-3 font-heading font-semibold text-primary shadow-ambient transition-shadow hover:shadow-ambient-lg"
        >
          {tier.cta.label}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col rounded-3xl bg-surface-container-lowest p-6 shadow-ambient">
      <span className="mb-3 inline-flex w-fit rounded-full bg-surface-container-high px-3 py-1 text-label-sm font-semibold text-on-surface-variant">
        {tier.badge}
      </span>
      <h3 className="font-heading text-headline-md font-bold text-on-surface">{tier.name}</h3>
      <p className="mt-1 text-body-md text-on-surface-variant">{tier.blurb}</p>
      <p className="mt-5 font-heading text-headline-xl font-bold leading-none text-on-surface">
        {tier.price}
        <span className="text-body-md font-normal text-on-surface-variant"> {tier.period}</span>
      </p>
      <ul className="mt-6 flex flex-1 flex-col gap-3">
        {tier.features.map((f) => (
          <li key={f} className="flex items-start gap-2.5 text-body-md text-on-surface">
            <Check />
            {f}
          </li>
        ))}
      </ul>
      <Link
        href={tier.cta.href}
        className="mt-7 inline-flex items-center justify-center rounded-full border border-outline-variant px-6 py-3 font-heading font-semibold text-on-surface transition-colors hover:bg-surface-container"
      >
        {tier.cta.label}
      </Link>
    </div>
  );
}

export default function PricingPage() {
  return (
    <div className="bg-surface">
      <MarketingNav active="pricing" />

      <main>
        <section className="mx-auto max-w-6xl px-margin-mobile pt-12 text-center md:px-margin-desktop">
          <h1 className="mx-auto max-w-2xl font-heading text-headline-lg-mobile font-bold text-on-surface md:text-headline-xl">
            Plans as sweet as your <span className="text-primary">ice cream</span>
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-body-lg text-on-surface-variant">
            Simple, transparent pricing to help your vending business grow from a single cart to a
            frozen empire.
          </p>
        </section>

        <section className="mx-auto grid max-w-6xl gap-6 px-margin-mobile py-12 md:grid-cols-3 md:items-start md:px-margin-desktop">
          {PRICING_TIERS.map((tier) => (
            <TierCard key={tier.id} tier={tier} />
          ))}
        </section>

        <section className="mx-auto grid max-w-6xl items-center gap-8 px-margin-mobile py-8 md:grid-cols-2 md:px-margin-desktop">
          <div>
            <h2 className="font-heading text-headline-lg-mobile font-bold text-on-surface">
              No hidden toppings, just pure efficiency.
            </h2>
            <p className="mt-3 text-body-md text-on-surface-variant">
              We believe in helping small businesses thrive. Our pricing is designed to scale with
              your volume — start for free, and only pay more when your revenue grows.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <div className="rounded-2xl border-l-4 border-secondary bg-surface-container-low px-4 py-3">
                <p className="font-heading text-headline-md font-bold text-secondary">99.9%</p>
                <p className="text-label-md text-on-surface-variant">Uptime guarantee</p>
              </div>
              <div className="rounded-2xl border-l-4 border-primary-container bg-surface-container-low px-4 py-3">
                <p className="font-heading text-headline-md font-bold text-primary">24/7</p>
                <p className="text-label-md text-on-surface-variant">Security monitoring</p>
              </div>
            </div>
          </div>
          <div className="flex items-center justify-center rounded-3xl bg-gradient-to-br from-secondary-container to-primary-container p-10">
            <svg viewBox="0 0 200 130" className="w-full max-w-sm" role="img" aria-label="Ice cream van">
              <rect x="20" y="40" width="120" height="55" rx="10" fill="var(--marketing-van, #ffffff)" stroke="#a03b56" strokeWidth="3" />
              <path d="M140 60h25l15 18v17h-40z" fill="#fff" stroke="#a03b56" strokeWidth="3" strokeLinejoin="round" />
              <rect x="30" y="34" width="100" height="12" rx="4" fill="#ff85a1" />
              <path d="M30 46h100l-8 10H38z" fill="#a1f2d9" opacity="0.7" />
              <circle cx="55" cy="100" r="11" fill="#fff" stroke="#28180b" strokeWidth="3" />
              <circle cx="150" cy="100" r="11" fill="#fff" stroke="#28180b" strokeWidth="3" />
              <path d="M95 18l6 14H89z" fill="#a03b56" />
              <circle cx="95" cy="16" r="6" fill="#ff85a1" />
            </svg>
          </div>
        </section>

        <section className="bg-surface-container-low py-14">
          <h2 className="mb-8 text-center font-heading text-headline-lg-mobile font-bold text-on-surface">
            Frequently asked questions
          </h2>
          <div className="px-margin-mobile">
            <FaqAccordion items={PRICING_FAQ} />
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
