import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { auth } from '@/auth';
import { db, users } from '@scooproute/db';

export const runtime = 'nodejs';

/**
 * The signed-in user's id, resolved by email (matching how the rest of the API
 * maps sessions to `users` rows). Used client-side to subscribe to the personal
 * realtime channel for accepted/arrived events (t35).
 */
export async function GET() {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ userId: null }, { status: 401 });
  }
  const user = await db.query.users.findFirst({ where: eq(users.email, session.user.email) });
  return NextResponse.json({ userId: user?.id ?? null });
}
