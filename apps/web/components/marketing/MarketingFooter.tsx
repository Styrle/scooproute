import Link from 'next/link';

/** Public-site footer (home, pricing). Matches the Sundae Modernism palette. */
export function MarketingFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-primary-container/50 bg-surface-container-low">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-margin-mobile py-8 md:flex-row md:items-center md:justify-between md:px-margin-desktop">
        <div>
          <p className="font-heading text-headline-md font-bold text-primary">ScoopRoute</p>
          <p className="text-label-sm text-on-surface-variant">
            © {year} ScoopRoute. Made with extra sprinkles.
          </p>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 text-label-md text-on-surface-variant">
          <Link href="/#contact" className="underline-offset-2 hover:text-primary hover:underline">
            Privacy
          </Link>
          <Link href="/#contact" className="underline-offset-2 hover:text-primary hover:underline">
            Terms
          </Link>
          <Link href="/#contact" className="underline-offset-2 hover:text-primary hover:underline">
            Safety
          </Link>
          <Link href="/#contact" className="underline-offset-2 hover:text-primary hover:underline">
            Support
          </Link>
        </nav>
      </div>
    </footer>
  );
}
