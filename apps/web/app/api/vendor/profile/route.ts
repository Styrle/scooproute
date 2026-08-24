import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getSession } from '@/lib/auth';
import { db, vendorProfiles } from '@scooproute/db';
import { createLogger } from '@scooproute/logger';
import { getVendorContextByEmail } from '@/lib/vendor/profile';
import { ProfileSchema } from '@/lib/vendor/schema';
import { isDemoMode } from '@/lib/demo/mode';
import { updateDemoProfile } from '@/lib/demo/store';

export const runtime = 'nodejs';

const log = createLogger('api/vendor/profile');

async function requireVendorEmail() {
  const session = await getSession();
  if (!session?.user?.email) {
    return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }
  if (session.user.role !== 'vendor') {
    return { error: NextResponse.json({ error: 'Vendors only' }, { status: 403 }) };
  }
  return { email: session.user.email };
}

export async function GET() {
  const ctx = await requireVendorEmail();
  if (ctx.error) return ctx.error;
  const resolved = await getVendorContextByEmail(ctx.email);
  return NextResponse.json({ profile: resolved?.profile ?? null });
}

/** t31 — update truck name, business ID, photo URL and contact phone. */
export async function PUT(req: Request) {
  const ctx = await requireVendorEmail();
  if (ctx.error) return ctx.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = ProfileSchema.safeParse(body);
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

  const { truckName, businessId, photoUrl, contactPhone } = parsed.data;

  if (isDemoMode()) {
    const profile = updateDemoProfile({
      truckName,
      businessId: businessId ?? null,
      photoUrl: photoUrl ?? null,
      contactPhone: contactPhone ?? null,
    });
    return NextResponse.json({ profile });
  }

  const [updated] = await db
    .update(vendorProfiles)
    .set({
      truckName,
      businessId: businessId ?? null,
      photoUrl: photoUrl ?? null,
      contactPhone: contactPhone ?? null,
      updatedAt: new Date(),
    })
    .where(eq(vendorProfiles.id, resolved.profile.id))
    .returning();

  log.info('vendor profile updated', { vendorId: resolved.profile.id });
  return NextResponse.json({ profile: updated });
}
