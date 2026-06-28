import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { auth } from '@/auth';
import { db, users, deletePushSubscription } from '@scooproute/db';

export const runtime = 'nodejs';

const UnsubscribeSchema = z.object({ endpoint: z.string().url() });

/** t38 — drop this browser's push subscription (explicit opt-out). */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const parsed = UnsubscribeSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 422 });
  }

  const user = await db.query.users.findFirst({ where: eq(users.email, session.user.email) });
  if (user) await deletePushSubscription(user.id, parsed.data.endpoint);

  return NextResponse.json({ ok: true });
}
