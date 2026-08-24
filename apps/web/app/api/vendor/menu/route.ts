import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { getSession } from '@/lib/auth';
import { db, menuItems, getMenuItems } from '@scooproute/db';
import { createLogger } from '@scooproute/logger';
import { getVendorContextByEmail } from '@/lib/vendor/profile';
import { MenuCreateSchema, MenuUpdateSchema, MenuDeleteSchema } from '@/lib/vendor/schema';
import { isDemoMode } from '@/lib/demo/mode';
import {
  addDemoMenuItem,
  deleteDemoMenuItem,
  getDemoMenu,
  updateDemoMenuItem,
} from '@/lib/demo/store';

export const runtime = 'nodejs';

const log = createLogger('api/vendor/menu');

/** Resolve the signed-in vendor's profile, or an error response. */
async function requireVendorProfile() {
  const session = await getSession();
  if (!session?.user?.email) {
    return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }
  if (session.user.role !== 'vendor') {
    return { error: NextResponse.json({ error: 'Vendors only' }, { status: 403 }) };
  }
  const ctx = await getVendorContextByEmail(session.user.email);
  if (!ctx?.profile) {
    return {
      error: NextResponse.json(
        { error: 'No vendor profile. Run `npm run db:seed` or create one first.' },
        { status: 404 },
      ),
    };
  }
  return { vendorId: ctx.profile.id };
}

async function readJson(req: Request) {
  try {
    return { body: await req.json() };
  } catch {
    return { error: NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 }) };
  }
}

export async function GET() {
  const ctx = await requireVendorProfile();
  if (ctx.error) return ctx.error;
  const items = isDemoMode() ? getDemoMenu() : await getMenuItems(ctx.vendorId);
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const ctx = await requireVendorProfile();
  if (ctx.error) return ctx.error;

  const { body, error } = await readJson(req);
  if (error) return error;

  const parsed = MenuCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request', issues: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const [item] = isDemoMode()
    ? [addDemoMenuItem(parsed.data.name, parsed.data.priceCents)]
    : await db
        .insert(menuItems)
        .values({
          vendorId: ctx.vendorId,
          name: parsed.data.name,
          priceCents: parsed.data.priceCents,
        })
        .returning();

  log.info('menu item added', { vendorId: ctx.vendorId, itemId: item?.id });
  return NextResponse.json({ item }, { status: 201 });
}

export async function PATCH(req: Request) {
  const ctx = await requireVendorProfile();
  if (ctx.error) return ctx.error;

  const { body, error } = await readJson(req);
  if (error) return error;

  const parsed = MenuUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request', issues: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const { id, ...changes } = parsed.data;
  if (Object.keys(changes).length === 0) {
    return NextResponse.json({ error: 'Nothing to update' }, { status: 422 });
  }

  // Scope to this vendor's own items so one vendor can't edit another's menu.
  const [item] = isDemoMode()
    ? [updateDemoMenuItem(id, changes) ?? undefined]
    : await db
        .update(menuItems)
        .set({ ...changes, updatedAt: new Date() })
        .where(and(eq(menuItems.id, id), eq(menuItems.vendorId, ctx.vendorId)))
        .returning();

  if (!item) {
    return NextResponse.json({ error: 'Item not found' }, { status: 404 });
  }
  return NextResponse.json({ item });
}

export async function DELETE(req: Request) {
  const ctx = await requireVendorProfile();
  if (ctx.error) return ctx.error;

  const { body, error } = await readJson(req);
  if (error) return error;

  const parsed = MenuDeleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request', issues: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const demoDeleted = isDemoMode() ? deleteDemoMenuItem(parsed.data.id) : null;
  const [deleted] = isDemoMode()
    ? [demoDeleted ? { id: demoDeleted } : undefined]
    : await db
        .delete(menuItems)
        .where(and(eq(menuItems.id, parsed.data.id), eq(menuItems.vendorId, ctx.vendorId)))
        .returning({ id: menuItems.id });

  if (!deleted) {
    return NextResponse.json({ error: 'Item not found' }, { status: 404 });
  }
  return NextResponse.json({ id: deleted.id });
}
