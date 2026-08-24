import { NextResponse } from 'next/server';
import { and, desc, eq } from 'drizzle-orm';
import { getSession } from '@/lib/auth';
import { db, users, scoopRequests, asGeoJSON } from '@scooproute/db';
import { createLogger } from '@scooproute/logger';
import { CreateRequestSchema } from '@/lib/requests/schema';
import { isDemoMode } from '@/lib/demo/mode';
import { addDemoLiveRequest, getDemoLiveRequests } from '@/lib/demo/store';

export const runtime = 'nodejs';

const log = createLogger('api/requests');
const REQUEST_TTL_MS = 30 * 60 * 1000;

/**
 * Resolve the signed-in session to a real `users` row by email. OAuth/email
 * users already have a DB row (adapter); the dev-login user maps to the seeded
 * customer. This keeps `customerId` a valid FK regardless of sign-in method.
 */
async function resolveDbUser(email: string) {
  return db.query.users.findFirst({ where: eq(users.email, email) });
}

/** t17 — write the request as a geo-point into PostGIS. */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (session.user.role !== 'customer') {
    return NextResponse.json({ error: 'Only customers can request a scoop' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = CreateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request', issues: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const { location, quantity, flavours } = parsed.data;
  const flavorNote = flavours && flavours.length > 0 ? flavours.join(', ') : null;

  if (isDemoMode()) {
    const created = addDemoLiveRequest({ location, quantity, flavorNote });
    log.info('scoop request created (demo)', { requestId: created.id, quantity });
    return NextResponse.json(
      { request: { id: created.id, status: created.status, expiresAt: created.expiresAt } },
      { status: 201 },
    );
  }

  const dbUser = await resolveDbUser(session.user.email);
  if (!dbUser) {
    return NextResponse.json(
      { error: 'No matching user. Run `npm run db:seed` or sign in again.' },
      { status: 404 },
    );
  }

  const [created] = await db
    .insert(scoopRequests)
    .values({
      customerId: dbUser.id,
      location,
      quantity,
      flavorNote,
      expiresAt: new Date(Date.now() + REQUEST_TTL_MS),
    })
    .returning({
      id: scoopRequests.id,
      status: scoopRequests.status,
      expiresAt: scoopRequests.expiresAt,
    });

  log.info('scoop request created', { requestId: created?.id, quantity });
  return NextResponse.json({ request: created }, { status: 201 });
}

/** The caller's currently-live requests (used to restore pin state on load). */
export async function GET() {
  const session = await getSession();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (isDemoMode()) return NextResponse.json({ requests: getDemoLiveRequests() });

  const dbUser = await resolveDbUser(session.user.email);
  if (!dbUser) return NextResponse.json({ requests: [] });

  const rows = await db
    .select({
      id: scoopRequests.id,
      quantity: scoopRequests.quantity,
      flavorNote: scoopRequests.flavorNote,
      status: scoopRequests.status,
      createdAt: scoopRequests.createdAt,
      expiresAt: scoopRequests.expiresAt,
      location: asGeoJSON(scoopRequests.location),
    })
    .from(scoopRequests)
    .where(and(eq(scoopRequests.customerId, dbUser.id), eq(scoopRequests.status, 'requested')))
    .orderBy(desc(scoopRequests.createdAt))
    .limit(5);

  const requests = rows.map((r) => {
    const geo = JSON.parse(r.location) as { coordinates: [number, number] };
    return { ...r, location: { lng: geo.coordinates[0], lat: geo.coordinates[1] } };
  });

  return NextResponse.json({ requests });
}
