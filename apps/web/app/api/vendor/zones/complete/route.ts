import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/auth';
import { completeZoneForVendor, markOrdersFulfilledByRequestIds } from '@scooproute/db';
import { publish, channels } from '@scooproute/realtime';
import { createLogger } from '@scooproute/logger';
import { getVendorContextByEmail } from '@/lib/vendor/profile';
import { notifyUsers } from '@/lib/push/notify';
import { isDemoMode } from '@/lib/demo/mode';
import { demoZoneDetail } from '@/lib/demo/fixtures';

export const runtime = 'nodejs';

const log = createLogger('api/vendor/zones/complete');

const CompleteSchema = z.object({
  lng: z.number().min(-180).max(180),
  lat: z.number().min(-90).max(90),
});

/** t40 — mark a reserved stop complete; its requests flip to fulfilled. */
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

  const parsed = CompleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request', issues: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const ctx = await getVendorContextByEmail(session.user.email);
  if (!ctx?.profile) {
    return NextResponse.json({ error: 'No vendor profile.' }, { status: 404 });
  }

  if (isDemoMode()) {
    const { reservedCount } = demoZoneDetail({ lng: parsed.data.lng, lat: parsed.data.lat });
    return NextResponse.json({ completed: reservedCount });
  }

  const { completed, customerIds, requestIds } = await completeZoneForVendor({
    vendorId: ctx.profile.id,
    point: { lng: parsed.data.lng, lat: parsed.data.lat },
  });

  // t44 — completing the stop fulfils any paid orders for those requests.
  await markOrdersFulfilledByRequestIds(requestIds).catch(() => {});

  // t35 — tell each customer the van has arrived (banner flips to "arrived").
  if (customerIds.length > 0) {
    try {
      await Promise.all(
        customerIds.map((customerId) =>
          publish(channels.customer(customerId), 'arrived', {
            vendorId: ctx.profile!.id,
            truckName: ctx.profile!.truckName,
          }),
        ),
      );
      await notifyUsers(customerIds, {
        title: `🍦 ${ctx.profile.truckName} has arrived!`,
        body: 'Your van is at the stop — come grab your scoop.',
        url: '/map',
        tag: `arrived:${ctx.profile.id}`,
      });
    } catch (err) {
      log.warn('arrival notifications failed (non-fatal)', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  log.info('stop completed', { vendorId: ctx.profile.id, completed });
  return NextResponse.json({ completed });
}
