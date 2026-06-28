import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { auth } from '@/auth';
import { db, users, listPayableForCustomer } from '@scooproute/db';

export const runtime = 'nodejs';

/** t44 — the customer's matched-but-unpaid requests, priced and ready to pay. */
export async function GET() {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ payable: [] }, { status: 401 });
  }
  const dbUser = await db.query.users.findFirst({ where: eq(users.email, session.user.email) });
  if (!dbUser) return NextResponse.json({ payable: [] });
  return NextResponse.json({ payable: await listPayableForCustomer(dbUser.id) });
}
