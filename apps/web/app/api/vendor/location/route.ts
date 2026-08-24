import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getSession } from '@/lib/auth';
import { db, vendorProfiles } from '@scooproute/db';
import { getVendorContextByEmail } from '@/lib/vendor/profile';
import { isDemoMode } from '@/lib/demo/mode';
import { setDemoVanLocation } from '@/lib/demo/store';

export const runtime = 'nodejs';

const LocationSchema = z.object({
  lng: z.number().min(-180).max(180),
  lat: z.number().min(-90).max(90),
});

/**
 * t34 — persist the vendor's latest position. The live stream goes over Ably
 * directly from the browser; this throttled write keeps a durable last-known
 * location so the customer map has an initial position and a no-realtime
 * fallback (polling /api/vans).
 */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (session.user.role !== 'vendor') {
    return NextResponse.json({ error: 'Vendors only' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = LocationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid location' }, { status: 422 });
  }

  const ctx = await getVendorContextByEmail(session.user.email);
  if (!ctx?.profile) {
    return NextResponse.json({ error: 'No vendor profile.' }, { status: 404 });
  }

  if (isDemoMode()) {
    setDemoVanLocation(parsed.data);
    return NextResponse.json({ ok: true });
  }

  await db
    .update(vendorProfiles)
    .set({ location: parsed.data, lastSeenAt: new Date(), updatedAt: new Date() })
    .where(eq(vendorProfiles.id, ctx.profile.id));

  return NextResponse.json({ ok: true });
}
