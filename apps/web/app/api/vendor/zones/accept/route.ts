import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/auth';
import { acceptZoneForVendor } from '@scooproute/db';
import { publish, channels } from '@scooproute/realtime';
import { createLogger } from '@scooproute/logger';
import { getVendorContextByEmail } from '@/lib/vendor/profile';
import { notifyUsers } from '@/lib/push/notify';
import { isDemoMode } from '@/lib/demo/mode';
import { demoZoneDetail } from '@/lib/demo/fixtures';

export const runtime = 'nodejs';

const log = createLogger('api/vendor/zones/accept');

const AcceptSchema = z.object({
  lng: z.number().min(-180).max(180),
  lat: z.number().min(-90).max(90),
});

/** t30 — vendor commits to a zone; its open requests get reserved to them. */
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

  const parsed = AcceptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request', issues: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const ctx = await getVendorContextByEmail(session.user.email);
  if (!ctx?.profile) {
    return NextResponse.json(
      { error: 'No vendor profile. Run `npm run db:seed` or create one first.' },
      { status: 404 },
    );
  }

  if (isDemoMode()) {
    // No requests to reserve and nobody to notify — report the queue this zone
    // is showing so the button lands on a truthful number.
    const { waitingCount } = demoZoneDetail({ lng: parsed.data.lng, lat: parsed.data.lat });
    return NextResponse.json({ reserved: waitingCount });
  }

  const { reserved, customerIds } = await acceptZoneForVendor({
    vendorId: ctx.profile.id,
    point: { lng: parsed.data.lng, lat: parsed.data.lat },
  });

  // t38 — tell each matched customer a van is on the way: a personal realtime
  // event (the t35 banner will consume it) plus a web push. Best-effort.
  if (customerIds.length > 0) {
    try {
      await Promise.all(
        customerIds.map((customerId) =>
          publish(channels.customer(customerId), 'accepted', {
            vendorId: ctx.profile!.id,
            truckName: ctx.profile!.truckName,
          }),
        ),
      );
      await notifyUsers(customerIds, {
        title: '🍦 A van is on the way!',
        body: `${ctx.profile.truckName} is heading to your area.`,
        url: '/map',
        tag: `accepted:${ctx.profile.id}`,
      });
    } catch (err) {
      log.warn('accept notifications failed (non-fatal)', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  log.info('zone accepted', { vendorId: ctx.profile.id, reserved });
  return NextResponse.json({ reserved });
}
