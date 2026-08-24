import { NextResponse } from 'next/server';
import { markOrderPaidBySession } from '@scooproute/db';
import { constructWebhookEvent, type Stripe } from '@scooproute/payments';
import { publish, channels } from '@scooproute/realtime';
import { notifyUsers } from '@/lib/push/notify';
import { createLogger } from '@scooproute/logger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('webhooks/stripe');

/**
 * t43/t44 — Stripe webhook. Verifies the signature, and on
 * `checkout.session.completed` marks the matching order paid (idempotent), then
 * notifies the customer and vendor. Always 200s on handled/duplicate events so
 * Stripe doesn't retry needlessly; 400 only on a bad signature.
 */
export async function POST(req: Request) {
  const sig = req.headers.get('stripe-signature');
  if (!sig) return NextResponse.json({ error: 'Missing signature' }, { status: 400 });

  const raw = await req.text();
  let event: Stripe.Event;
  try {
    event = await constructWebhookEvent(raw, sig);
  } catch (err) {
    log.warn('signature verification failed', {
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  if (event.type === 'checkout.session.completed') {
    const sess = event.data.object as Stripe.Checkout.Session;
    const paymentIntentId =
      typeof sess.payment_intent === 'string' ? sess.payment_intent : null;

    const order = await markOrderPaidBySession(sess.id, paymentIntentId);
    if (order) {
      try {
        await publish(channels.customer(order.customerId), 'order_paid', {
          orderId: order.id,
          amountCents: order.amountCents,
        });
        await notifyUsers([order.customerId], {
          title: '✅ Payment received',
          body: 'Your scoop order is confirmed — see you at the van!',
          url: '/history',
          tag: `order:${order.id}`,
        });
      } catch {
        /* notifications are best-effort */
      }
      log.info('order paid', { orderId: order.id });
    }
  }

  return NextResponse.json({ received: true });
}
