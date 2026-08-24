import { isDemoMode } from '@/lib/demo/mode';

const PRIMARY =
  'inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 ' +
  'font-heading text-label-md font-semibold text-on-primary shadow-ambient transition-shadow ' +
  'hover:shadow-ambient-lg';

const SECONDARY =
  'inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-outline-variant ' +
  'bg-surface px-5 py-3 font-heading text-label-md font-semibold text-on-surface transition-colors ' +
  'hover:bg-surface-container';

/**
 * The demo's front door, shown on /login and /signup when the deployment runs in
 * demo mode. Plain anchors to the enter endpoint rather than `next/link`: the
 * target is a redirecting route handler, so client navigation buys nothing and
 * prefetching it would set the cookie before anyone clicked.
 *
 * Renders nothing in live mode, so both pages can include it unconditionally.
 */
export function DemoEntry() {
  if (!isDemoMode()) return null;

  return (
    <div className="border-secondary/40 bg-secondary-container/30 rounded-2xl border p-4">
      <p className="font-heading text-label-md text-on-secondary-container font-semibold">
        Demo mode
      </p>
      <p className="text-label-sm text-on-surface-variant mb-3">
        Jump straight into either surface with sample data — no account, no database.
      </p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <a className={PRIMARY} href="/api/demo/enter?role=vendor&next=/vendor/dashboard">
          Vendor dashboard
        </a>
        <a className={SECONDARY} href="/api/demo/enter?role=customer&next=/map">
          Customer app
        </a>
      </div>
    </div>
  );
}
