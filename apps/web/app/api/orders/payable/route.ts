import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getSession } from '@/lib/auth';
import { db, users, listPayableForCustomer } from '@scooproute/db';
import { isDemoMode } from '@/lib/demo/mode';
import { demoPayable } from '@/lib/demo/fixtures';

export const runtime = 'nodejs';

/** t44 — the customer's matched-but-unpaid requests, priced and ready to pay. */
export async function GET() {
  const session = await getSession();
  if (!session?.user?.email) {
    return NextResponse.json({ payable: [] }, { status: 401 });
  }
  if (isDemoMode()) return NextResponse.json({ payable: demoPayable() });

  const dbUser = await db.query.users.findFirst({ where: eq(users.email, session.user.email) });
  if (!dbUser) return NextResponse.json({ payable: [] });
  return NextResponse.json({ payable: await listPayableForCustomer(dbUser.id) });
}
