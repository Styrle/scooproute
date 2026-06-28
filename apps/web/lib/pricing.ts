/**
 * Pricing tiers for the public /pricing page.
 *
 * Figures are the agreed plan: Sno-Cone £0 / Classic Scoop £29 / Sprinkle Elite
 * £99. This file is the single source of truth — change a tier here and the page
 * (and any future Stripe products built from it) follow. Amounts are display
 * strings; this page is marketing only (the in-app per-order flow is separate,
 * priced in pence).
 */
export interface PricingTier {
  id: 'sno-cone' | 'classic-scoop' | 'sprinkle-elite';
  name: string;
  badge: string;
  blurb: string;
  price: string;
  period: string;
  features: string[];
  cta: { label: string; href: string };
  featured?: boolean;
}

export const PRICING_TIERS: PricingTier[] = [
  {
    id: 'sno-cone',
    name: 'Sno-Cone',
    badge: 'Beginner',
    blurb: 'Perfect for new vendors starting their first route.',
    price: '£0',
    period: '/forever',
    features: ['1 active route', 'Basic inventory tracking', 'Community support'],
    cta: { label: 'Get started', href: '/signup' },
  },
  {
    id: 'classic-scoop',
    name: 'Classic Scoop',
    badge: 'Pro Vendor',
    blurb: 'For active vendors ready to optimise their daily operations.',
    price: '£29',
    period: '/month',
    features: [
      'Unlimited routes',
      'Smart route optimiser',
      'Sales analytics & trends',
      'Priority email support',
    ],
    cta: { label: 'Subscribe now', href: '/signup' },
    featured: true,
  },
  {
    id: 'sprinkle-elite',
    name: 'Sprinkle Elite',
    badge: 'Fleet Management',
    blurb: 'Advanced tools for fleet owners and large franchises.',
    price: '£99',
    period: '/month',
    features: [
      'Fleet real-time tracking',
      'Wholesale inventory API',
      'Multi-user permissions',
      'Dedicated success manager',
    ],
    cta: { label: 'Contact sales', href: '/#contact' },
  },
];

export const PRICING_FAQ = [
  {
    q: 'Can I change my plan later?',
    a: 'Yes — upgrade or downgrade at any time from your vendor settings. Changes take effect at the start of your next billing cycle, and nothing locks you in.',
  },
  {
    q: 'Is there a long-term contract?',
    a: 'No. Every paid plan is month-to-month, so you can pause or cancel whenever the season slows down.',
  },
  {
    q: 'What payment methods do you accept?',
    a: 'All major cards via Stripe. Your customers also pay for their scoops in-app through the same secure checkout.',
  },
  {
    q: 'Do you offer seasonal pauses?',
    a: 'Absolutely. Ice cream is seasonal — pause your subscription over the winter and pick straight back up when the sun returns.',
  },
];
