import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getSession } from '@/lib/auth';
import { db, users, listFavourites, addFavourite, removeFavourite } from '@scooproute/db';
import { isDemoMode } from '@/lib/demo/mode';
import { addDemoFavourite, getDemoFavourites, removeDemoFavourite } from '@/lib/demo/store';

export const runtime = 'nodejs';

async function customerId(email: string): Promise<string | null> {
  const u = await db.query.users.findFirst({ where: eq(users.email, email) });
  return u?.id ?? null;
}

const MutateSchema = z.object({
  kind: z.enum(['flavour', 'vendor']),
  value: z.string().trim().min(1).max(200),
});

/** t21 — the customer's favourites (flavours + vendors). */
export async function GET() {
  const session = await getSession();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (isDemoMode()) return NextResponse.json(getDemoFavourites());

  const id = await customerId(session.user.email);
  if (!id) return NextResponse.json({ flavours: [], vendors: [] });
  return NextResponse.json(await listFavourites(id));
}

/** t21 — save a favourite. */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const parsed = MutateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid favourite' }, { status: 422 });

  if (isDemoMode()) {
    addDemoFavourite(parsed.data.kind, parsed.data.value);
    return NextResponse.json({ ok: true });
  }

  const id = await customerId(session.user.email);
  if (!id) return NextResponse.json({ error: 'No matching user' }, { status: 404 });

  await addFavourite(id, parsed.data.kind, parsed.data.value);
  return NextResponse.json({ ok: true });
}

/** t21 — remove a favourite. */
export async function DELETE(req: Request) {
  const session = await getSession();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const parsed = MutateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid favourite' }, { status: 422 });

  if (isDemoMode()) {
    removeDemoFavourite(parsed.data.kind, parsed.data.value);
    return NextResponse.json({ ok: true });
  }

  const id = await customerId(session.user.email);
  if (!id) return NextResponse.json({ error: 'No matching user' }, { status: 404 });

  await removeFavourite(id, parsed.data.kind, parsed.data.value);
  return NextResponse.json({ ok: true });
}
