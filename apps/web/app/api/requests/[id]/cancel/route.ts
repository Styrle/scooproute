import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getSession } from '@/lib/auth';
import { db, users, cancelRequestForCustomer } from '@scooproute/db';
import { createLogger } from '@scooproute/logger';
import { isDemoMode } from '@/lib/demo/mode';
import { cancelDemoLiveRequest } from '@/lib/demo/store';

export const runtime = 'nodejs';

const log = createLogger('api/requests/cancel');

/**
 * t48 — withdraw a live or matched request before it's served. Customer-scoped.
 * Any still-pending order for the request is cancelled in the same transaction,
 * so an abandoned checkout can't be paid afterwards.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (session.user.role !== 'customer') {
    return NextResponse.json({ error: 'Customers only' }, { status: 403 });
  }

  if (isDemoMode()) {
    // History rows aren't in the live-pin store, so drop whichever matches and
    // report success either way — the click has to read as done.
    cancelDemoLiveRequest(id);
    return NextResponse.json({ ok: true, cancelledOrder: false });
  }

  const dbUser = await db.query.users.findFirst({ where: eq(users.email, session.user.email) });
  if (!dbUser) return NextResponse.json({ error: 'No matching user' }, { status: 404 });

  const result = await cancelRequestForCustomer(id, dbUser.id);
  if (!result) {
    return NextResponse.json(
      { error: 'That request can’t be cancelled (already served or withdrawn).' },
      { status: 409 },
    );
  }

  log.info('request withdrawn', { requestId: id, cancelledOrder: result.cancelledOrder });
  return NextResponse.json({ ok: true, cancelledOrder: result.cancelledOrder });
}
