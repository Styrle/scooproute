import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getSession } from '@/lib/auth';
import { db, vendorProfiles } from '@scooproute/db';
import { setVendorOnline } from '@scooproute/redis';
import { createLogger } from '@scooproute/logger';
import { getVendorContextByEmail } from '@/lib/vendor/profile';
import { PresenceSchema } from '@/lib/vendor/schema';
import { isDemoMode } from '@/lib/demo/mode';
import { setDemoPresence } from '@/lib/demo/store';

export const runtime = 'nodejs';

const log = createLogger('api/vendor/presence');

async function requireVendor() {
  const session = await getSession();
  if (!session?.user?.email) {
    return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }
  if (session.user.role !== 'vendor') {
    return { error: NextResponse.json({ error: 'Vendors only' }, { status: 403 }) };
  }
  return { email: session.user.email };
}

/** Current presence — lets the toggle re-hydrate without a full reload. */
export async function GET() {
  const ctx = await requireVendor();
  if (ctx.error) return ctx.error;

  const resolved = await getVendorContextByEmail(ctx.email);
  if (!resolved?.profile) {
    return NextResponse.json({ online: false, lastSeenAt: null });
  }
  return NextResponse.json({
    online: resolved.profile.isOnline,
    lastSeenAt: resolved.profile.lastSeenAt,
  });
}

/**
 * t24 — set vendor availability. Writes the durable flag to Postgres and
 * mirrors membership into the Redis online set (best-effort; Redis being down
 * or unconfigured never fails the request). Location stays untouched here —
 * live van position is published in Phase 3 (t34).
 */
export async function POST(req: Request) {
  const ctx = await requireVendor();
  if (ctx.error) return ctx.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = PresenceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request', issues: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const resolved = await getVendorContextByEmail(ctx.email);
  if (!resolved?.profile) {
    return NextResponse.json(
      { error: 'No vendor profile. Run `npm run db:seed` or create one first.' },
      { status: 404 },
    );
  }

  const { online } = parsed.data;
  const now = new Date();

  if (isDemoMode()) {
    const profile = setDemoPresence(online);
    return NextResponse.json({ online: profile.isOnline, lastSeenAt: profile.lastSeenAt });
  }

  const [updated] = await db
    .update(vendorProfiles)
    .set({ isOnline: online, lastSeenAt: now, updatedAt: now })
    .where(eq(vendorProfiles.id, resolved.profile.id))
    .returning({ isOnline: vendorProfiles.isOnline, lastSeenAt: vendorProfiles.lastSeenAt });

  try {
    await setVendorOnline(resolved.profile.id, online);
  } catch (err) {
    log.warn('redis presence mirror failed (non-fatal)', {
      error: err instanceof Error ? err.message : String(err),
    });
  }

  log.info('vendor presence updated', { vendorId: resolved.profile.id, online });
  return NextResponse.json({
    online: updated?.isOnline ?? online,
    lastSeenAt: updated?.lastSeenAt,
  });
}
