import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getSession } from '@/lib/auth';
import { db, users, createReview } from '@scooproute/db';
import { createLogger } from '@scooproute/logger';
import { isDemoMode } from '@/lib/demo/mode';

export const runtime = 'nodejs';

const log = createLogger('api/orders/review');

const ReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(500).optional(),
});

const ERROR_STATUS: Record<string, number> = {
  not_found: 404,
  not_fulfilled: 409,
  invalid: 422,
};

const ERROR_MESSAGE: Record<string, string> = {
  not_found: 'Order not found.',
  not_fulfilled: 'You can rate a van once your scoop has been served.',
  invalid: 'Pick a rating from 1 to 5 stars.',
};

/** t49 — leave a star rating + optional note for a fulfilled order. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (session.user.role !== 'customer') {
    return NextResponse.json({ error: 'Customers only' }, { status: 403 });
  }

  const parsed = ReviewSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Pick a rating from 1 to 5 stars.' }, { status: 422 });
  }

  if (isDemoMode()) {
    log.info('review left (demo)', { orderId: id, rating: parsed.data.rating });
    return NextResponse.json({ ok: true, rating: parsed.data.rating });
  }

  const dbUser = await db.query.users.findFirst({ where: eq(users.email, session.user.email) });
  if (!dbUser) return NextResponse.json({ error: 'No matching user' }, { status: 404 });

  const result = await createReview({
    orderId: id,
    customerId: dbUser.id,
    rating: parsed.data.rating,
    comment: parsed.data.comment ?? null,
  });

  if ('error' in result) {
    return NextResponse.json(
      { error: ERROR_MESSAGE[result.error] },
      { status: ERROR_STATUS[result.error] },
    );
  }

  log.info('review left', { orderId: id, rating: result.review.rating });
  return NextResponse.json({ ok: true, rating: result.review.rating });
}
