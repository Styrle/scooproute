import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getSession } from '@/lib/auth';
import { db, users, markOrderPaidById } from '@scooproute/db';
import { isPaymentsConfigured } from '@scooproute/payments';
import { publish, channels } from '@scooproute/realtime';
import { isDemoMode } from '@/lib/demo/mode';

export const runtime = 'nodejs';

/**
 * t44 — simulate payment when Stripe isn't configured (dev/preview only). Marks
 * the order paid so the lifecycle is fully exercisable without keys. Refuses
 * when payments ARE configured (real money goes through Checkout + webhook) and
 * in production.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Demo mode is the one production-shaped build where this path stays open:
  // there is no Stripe, no money and no order table behind it.
  if (isDemoMode()) return NextResponse.json({ ok: true, status: 'paid' });

  if (isPaymentsConfigured() || process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Not available' }, { status: 404 });
  }
  const session = await getSession();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const dbUser = await db.query.users.findFirst({ where: eq(users.email, session.user.email) });
  if (!dbUser) return NextResponse.json({ error: 'No matching user' }, { status: 404 });

  const order = await markOrderPaidById(id, dbUser.id);
  if (!order) return NextResponse.json({ error: 'No pending order' }, { status: 409 });

  await publish(channels.customer(dbUser.id), 'order_paid', {
    orderId: order.id,
    amountCents: order.amountCents,
  });
  return NextResponse.json({ ok: true, status: order.status });
}
