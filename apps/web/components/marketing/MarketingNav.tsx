import Link from 'next/link';

/**
 * Marketing chrome used across the public pages (home, pricing). Internal app
 * surfaces keep their own nav. Links resolve to real routes / on-page anchors so
 * nothing dead-ends; "Start Vending" is the primary sign-up CTA.
 */
export function MarketingNav({ active }: { active?: 'home' | 'pricing' }) {
  const link = (href: string, label: string, key: string) => (
    <Link
      href={href}
      className={`text-label-md transition-colors hover:text-primary ${
        active === key ? 'font-semibold text-primary' : 'text-on-surface-variant'
      }`}
    >
      {label}
    </Link>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-outline-variant/40 bg-surface/80 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-margin-mobile py-3 md:px-margin-desktop">
        <Link href="/" className="font-heading text-headline-md font-bold text-primary">
          ScoopRoute
        </Link>

        <div className="hidden items-center gap-7 md:flex">
          {link('/', 'Home', 'home')}
          {link('/#features', 'Features', 'features')}
          {link('/pricing', 'Pricing', 'pricing')}
          {link('/#contact', 'Contact', 'contact')}
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="hidden text-label-md text-on-surface-variant transition-colors hover:text-primary sm:block"
          >
            Login
          </Link>
          <Link
            href="/signup"
            className="rounded-full bg-primary px-4 py-2 text-label-md font-semibold text-on-primary shadow-ambient transition-shadow hover:shadow-ambient-lg"
          >
            Start Vending
          </Link>
        </div>
      </nav>
    </header>
  );
}
