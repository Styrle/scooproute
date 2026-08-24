import { redirect } from 'next/navigation';
import { signOut } from '@/auth';
import { requireRole } from '@/lib/auth';
import { getVendorContextByEmail } from '@/lib/vendor/profile';
import { VendorShell } from '@/components/vendor/VendorShell';
import { DemoBanner } from '@/components/demo/DemoBanner';
import { isDemoMode } from '@/lib/demo/mode';

/**
 * Vendor surface shell (t23) — responsive desktop layout with a sidebar
 * (DESIGN.md). Guarded server-side for role=vendor (t09), in addition to edge
 * middleware. The vendor profile (truck name + presence) is resolved here and
 * passed to the client shell; if the DB is unreachable in dev, it degrades to
 * sensible defaults rather than failing the whole surface.
 */
export default async function VendorLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole('vendor');

  let truckName = user.name ?? 'Your truck';
  let isOnline = false;
  let hasProfile = false;
  let vendorId: string | null = null;

  if (user.email) {
    try {
      const ctx = await getVendorContextByEmail(user.email);
      if (ctx?.profile) {
        truckName = ctx.profile.truckName;
        isOnline = ctx.profile.isOnline;
        hasProfile = true;
        vendorId = ctx.profile.id;
      }
    } catch {
      // DB not reachable in dev — keep defaults, presence toggle disabled.
    }
  }

  async function signOutAction() {
    'use server';
    if (isDemoMode()) redirect('/api/demo/exit');
    await signOut({ redirectTo: '/' });
  }

  return (
    <VendorShell
      truckName={truckName}
      initialOnline={isOnline}
      hasProfile={hasProfile}
      vendorId={vendorId}
      signOutAction={signOutAction}
    >
      <DemoBanner />
      {children}
    </VendorShell>
  );
}
