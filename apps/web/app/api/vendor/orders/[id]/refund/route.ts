import { NextResponse } from 'next/server';
import { getVendorOrder, markOrderRefunded } from '@scooproute/db';
import { isPaymentsConfigured, createRefund } from '@scooproute/payments';
import { publish, channels } from '@scooproute/realtime';
import { getSession } from '@/lib/auth';
import { getVendorContextByEmail } from '@/lib/vendor/profile';
import { notifyUsers } from '@/lib/push/notify';
import { createLogger } from '@scooproute/logger';
import { isDemoMode } from '@/lib/demo/mode';

export const runtime = 'nodejs';

const log = createLogger('api/vendor/orders/refund');

/**
 * t48 — vendor refunds a paid order. Issues a Stripe refund against the order's
 * PaymentIntent when payments are configured; in dev (no Stripe) it skips
 * straight to recording the refund so the lifecycle stays exercisable. Gated on
 * `status = 'paid'`, so a fulfilled or already-refunded order is refused.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (session.user.role !== 'vendor') {
    return NextResponse.json({ error: 'Vendors only' }, { status: 403 });
  }

  const ctx = await getVendorContextByEmail(session.user.email);
  if (!ctx?.profile) return NextResponse.json({ error: 'No vendor profile.' }, { status: 404 });

  if (isDemoMode()) {
    log.info('order refunded (demo)', { orderId: id });
    return NextResponse.json({ ok: true, status: 'refunded' });
  }

  const order = await getVendorOrder(id, ctx.profile.id);
  if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
  if (order.status !== 'paid') {
    return NextResponse.json({ error: 'Only a paid order can be refunded.' }, { status: 409 });
  }

  // Reverse the money first (when Stripe is live); only record the refund if it succeeds.
  if (isPaymentsConfigured()) {
    if (!order.stripePaymentIntentId) {
      return NextResponse.json({ error: 'No payment reference on this order.' }, { status: 409 });
    }
    try {
      await createRefund(order.stripePaymentIntentId);
    } catch (err) {
      log.error('stripe refund failed', {
        orderId: order.id,
        error: err instanceof Error ? err.message : String(err),
      });
      return NextResponse.json({ error: 'Refund failed at the processor.' }, { status: 502 });
    }
  }

  const refunded = await markOrderRefunded(order.id, ctx.profile.id);
  if (!refunded) {
    // Lost a race (already transitioned) — treat as success since money is reversed.
    return NextResponse.json({ ok: true, status: 'refunded' });
  }

  try {
    await publish(channels.customer(refunded.customerId), 'order_refunded', {
      orderId: refunded.id,
      amountCents: refunded.amountCents,
    });
    await notifyUsers([refunded.customerId], {
      title: '↩️ Refund issued',
      body: `${ctx.profile.truckName} refunded your scoop order.`,
      url: '/history',
      tag: `refund:${refunded.id}`,
    });
  } catch {
    /* notifications are best-effort */
  }

  log.info('order refunded', { orderId: refunded.id, vendorId: ctx.profile.id });
  return NextResponse.json({ ok: true, status: refunded.status });
}
