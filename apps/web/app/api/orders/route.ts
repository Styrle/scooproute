import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getSession } from '@/lib/auth';
import {
  db,
  users,
  getMatchedRequestForOrder,
  getVendorAveragePriceCents,
  createOrder,
} from '@scooproute/db';
import { isPaymentsConfigured, createCheckoutSession } from '@scooproute/payments';
import { createLogger } from '@scooproute/logger';
import { isDemoMode } from '@/lib/demo/mode';
import { demoPayable } from '@/lib/demo/fixtures';

export const runtime = 'nodejs';

const log = createLogger('api/orders');

const CreateSchema = z.object({ requestId: z.string().uuid() });

/**
 * t43/t44 — start payment for a matched request. Prices it from the vendor's
 * in-stock menu average × quantity, creates a pending order, and (when Stripe is
 * configured) a Checkout session to redirect to. Without Stripe it returns the
 * order id so a dev confirm can simulate payment.
 */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (session.user.role !== 'customer') {
    return NextResponse.json({ error: 'Customers only' }, { status: 403 });
  }

  const parsed = CreateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 422 });
  }

  if (isDemoMode()) {
    // No Stripe and no order table in the demo: hand back an id the client can
    // "confirm" so the pay-then-receipt flow is still walkable.
    const quote = demoPayable().find((p) => p.requestId === parsed.data.requestId);
    if (!quote) {
      return NextResponse.json(
        { error: 'That request isn’t matched to a van yet.' },
        { status: 409 },
      );
    }
    return NextResponse.json({ orderId: crypto.randomUUID(), url: null, configured: false });
  }

  const dbUser = await db.query.users.findFirst({ where: eq(users.email, session.user.email) });
  if (!dbUser) return NextResponse.json({ error: 'No matching user' }, { status: 404 });

  const match = await getMatchedRequestForOrder(parsed.data.requestId, dbUser.id);
  if (!match) {
    return NextResponse.json(
      { error: 'That request isn’t matched to a van yet.' },
      { status: 409 },
    );
  }

  const avg = await getVendorAveragePriceCents(match.vendorId);
  if (avg == null || avg <= 0) {
    return NextResponse.json(
      { error: 'This van hasn’t priced its menu yet — pay at the window.' },
      { status: 409 },
    );
  }
  const amountCents = match.quantity * avg;

  const order = await createOrder({
    requestId: parsed.data.requestId,
    customerId: dbUser.id,
    vendorId: match.vendorId,
    amountCents,
  });

  if (order.status !== 'pending') {
    return NextResponse.json({ error: 'This order is already paid.' }, { status: 409 });
  }

  if (!isPaymentsConfigured()) {
    // Dev path: no Stripe — the client simulates payment via dev-confirm.
    return NextResponse.json({ orderId: order.id, url: null, configured: false });
  }

  const origin = new URL(req.url).origin;
  try {
    const checkout = await createCheckoutSession({
      amountCents,
      currency: order.currency,
      productName: `ScoopRoute — ${match.quantity} ${match.quantity === 1 ? 'scoop' : 'scoops'}`,
      successUrl: `${origin}/orders/success?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${origin}/map`,
      metadata: { orderId: order.id, requestId: parsed.data.requestId },
    });
    // Persist the session id so the webhook can resolve it back to this order.
    await createOrder({
      requestId: parsed.data.requestId,
      customerId: dbUser.id,
      vendorId: match.vendorId,
      amountCents,
      stripeSessionId: checkout.id,
    });
    return NextResponse.json({ orderId: order.id, url: checkout.url, configured: true });
  } catch (err) {
    log.error('checkout session failed', {
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json({ error: 'Could not start checkout.' }, { status: 502 });
  }
}
