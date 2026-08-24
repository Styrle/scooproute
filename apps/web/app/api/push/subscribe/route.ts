import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getSession } from '@/lib/auth';
import { db, users, upsertPushSubscription } from '@scooproute/db';
import { isDemoMode } from '@/lib/demo/mode';

export const runtime = 'nodejs';

const SubscribeSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({ p256dh: z.string().min(1), auth: z.string().min(1) }),
});

/** t38 — store this browser's push subscription for the signed-in user. */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const parsed = SubscribeSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid subscription' }, { status: 422 });
  }

  // Nothing to store against in demo mode; accept so the opt-in UI settles.
  if (isDemoMode()) return NextResponse.json({ ok: true });

  const user = await db.query.users.findFirst({ where: eq(users.email, session.user.email) });
  if (!user) return NextResponse.json({ error: 'No matching user' }, { status: 404 });

  await upsertPushSubscription({
    userId: user.id,
    endpoint: parsed.data.endpoint,
    p256dh: parsed.data.keys.p256dh,
    auth: parsed.data.keys.auth,
  });

  return NextResponse.json({ ok: true });
}
