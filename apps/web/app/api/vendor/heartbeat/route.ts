import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getSession } from '@/lib/auth';
import { db, vendorProfiles } from '@scooproute/db';
import { setVendorOnline } from '@scooproute/redis';
import { createLogger } from '@scooproute/logger';
import { getVendorContextByEmail } from '@/lib/vendor/profile';
import { isDemoMode } from '@/lib/demo/mode';
import { setDemoPresence } from '@/lib/demo/store';

export const runtime = 'nodejs';

const log = createLogger('api/vendor/heartbeat');

/**
 * t41 — presence heartbeat. While a vendor's portal is open and online, the
 * client pings this on an interval to bump `last_seen_at`. This is independent
 * of GPS (the t34 location persist only fires when a position is available), so
 * a vendor who is online but not broadcasting still stays "fresh" and isn't
 * swept by the stale-cleanup job. Best-effort re-asserts Redis membership too,
 * in case a prior sweep evicted them.
 */
export async function POST() {
  const session = await getSession();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (session.user.role !== 'vendor') {
    return NextResponse.json({ error: 'Vendors only' }, { status: 403 });
  }

  const ctx = await getVendorContextByEmail(session.user.email);
  if (!ctx?.profile) {
    return NextResponse.json({ error: 'No vendor profile.' }, { status: 404 });
  }

  // Only refresh while genuinely online — a heartbeat never resurrects a vendor
  // who has gone offline (the toggle owns that transition).
  if (!ctx.profile.isOnline) {
    return NextResponse.json({ online: false });
  }

  const now = new Date();

  if (isDemoMode()) {
    const profile = setDemoPresence(true);
    return NextResponse.json({ online: true, lastSeenAt: profile.lastSeenAt?.toISOString() });
  }

  await db
    .update(vendorProfiles)
    .set({ lastSeenAt: now })
    .where(eq(vendorProfiles.id, ctx.profile.id));

  try {
    await setVendorOnline(ctx.profile.id, true);
  } catch (err) {
    log.warn('redis presence refresh failed (non-fatal)', {
      error: err instanceof Error ? err.message : String(err),
    });
  }

  return NextResponse.json({ online: true, lastSeenAt: now.toISOString() });
}
