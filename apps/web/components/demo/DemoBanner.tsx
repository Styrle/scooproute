import { isDemoMode } from '@/lib/demo/mode';
import { readDemoRole } from '@/lib/demo/session';

const LINK =
  'rounded-full border border-on-secondary-container/25 px-3 py-1 font-heading text-label-sm ' +
  'font-semibold text-on-secondary-container transition-colors hover:bg-on-secondary-container/10';

/**
 * Standing reminder that nothing on screen is real, plus the two things someone
 * previewing the app always wants next: see the other side, or leave. Rendered
 * at the top of both surfaces; renders nothing in live mode.
 */
export async function DemoBanner() {
  if (!isDemoMode()) return null;
  const role = await readDemoRole();
  if (!role) return null;

  const other = role === 'vendor' ? 'customer' : 'vendor';
  const otherHref =
    other === 'vendor'
      ? '/api/demo/enter?role=vendor&next=/vendor/dashboard'
      : '/api/demo/enter?role=customer&next=/map';

  return (
    <div className="bg-secondary-container px-margin-mobile text-on-secondary-container md:px-margin-desktop flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
      <p className="text-label-sm flex-1">
        <span className="font-heading font-semibold">Demo</span> — sample data, signed in as the
        {role === 'vendor' ? ' vendor' : ' customer'}. Nothing here is saved.
      </p>
      <a className={LINK} href={otherHref}>
        View as {other}
      </a>
      <a className={LINK} href="/api/demo/exit">
        Exit demo
      </a>
    </div>
  );
}
