import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getSession } from '@/lib/auth';
import { db, users, getOrderForCustomer } from '@scooproute/db';
import { isDemoMode } from '@/lib/demo/mode';
import { demoPayable } from '@/lib/demo/fixtures';

export const runtime = 'nodejs';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (isDemoMode()) {
    const amountCents = demoPayable()[0]?.amountCents ?? 0;
    return NextResponse.json({ order: { id, status: 'paid', amountCents, currency: 'gbp' } });
  }

  const dbUser = await db.query.users.findFirst({ where: eq(users.email, session.user.email) });
  if (!dbUser) return NextResponse.json({ error: 'No matching user' }, { status: 404 });

  const order = await getOrderForCustomer(id, dbUser.id);
  if (!order) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({
    order: {
      id: order.id,
      status: order.status,
      amountCents: order.amountCents,
      currency: order.currency,
    },
  });
}
