import { requireRole } from '@/lib/auth';
import { BottomNav } from '@/components/BottomNav';
import { DemoBanner } from '@/components/demo/DemoBanner';

/**
 * Customer surface shell — mobile-first, one-handed, bottom-heavy navigation
 * (DESIGN.md). Guarded server-side for role=customer (t09); tabs are t19.
 */
export default async function CustomerLayout({ children }: { children: React.ReactNode }) {
  await requireRole('customer');

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <DemoBanner />
      <div className="min-h-0 flex-1">{children}</div>
      <BottomNav />
    </div>
  );
}
