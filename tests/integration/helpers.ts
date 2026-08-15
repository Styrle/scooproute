import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';

/**
 * A dedicated raw postgres.js client for seeding and assertions, separate from
 * the `@scooproute/db` `db` the queries-under-test use (both point at the same
 * DATABASE_URL). Seeding goes through raw SQL — never Drizzle's relational /
 * returning() API on a geography column — per the PostGIS gotchas.
 */
export const TEST_DATABASE_URL =
  process.env.DATABASE_URL || 'postgresql://scoop:scoop@localhost:5432/scooproute';

export const sql = postgres(TEST_DATABASE_URL, { max: 4, onnotice: () => {} });

const TABLES = [
  'users',
  'vendor_profiles',
  'menu_items',
  'scoop_requests',
  'orders',
  'reviews',
] as const;

/** Apply the hand-built schema (drops + recreates the tables). */
export async function applySchema(): Promise<void> {
  const ddl = readFileSync(fileURLToPath(new URL('./schema.sql', import.meta.url)), 'utf8');
  await sql.unsafe(ddl);
}

/** Wipe every table between tests for isolation. */
export async function resetDb(): Promise<void> {
  await sql.unsafe(
    `TRUNCATE ${TABLES.join(', ')} RESTART IDENTITY CASCADE`,
  );
}

export async function closeDb(): Promise<void> {
  await sql.end({ timeout: 5 });
}

let seq = 0;
const uniqueEmail = (role: string) => `${role}-${++seq}-${process.pid}@example.test`;

export async function createUser(
  opts: { role?: 'customer' | 'vendor' | 'admin'; email?: string; name?: string } = {},
): Promise<string> {
  const role = opts.role ?? 'customer';
  const [row] = await sql`
    INSERT INTO users (email, role, name)
    VALUES (${opts.email ?? uniqueEmail(role)}, ${role}, ${opts.name ?? 'Test User'})
    RETURNING id
  `;
  return row!.id as string;
}

/** Create a vendor user + profile. Location stays NULL (the relational read of a
 * geography column would throw on local PostGIS — see CONTEXT gotchas). */
export async function createVendor(
  opts: { truckName?: string; email?: string } = {},
): Promise<{ userId: string; vendorId: string }> {
  const userId = await createUser({ role: 'vendor', email: opts.email });
  const [row] = await sql`
    INSERT INTO vendor_profiles (user_id, truck_name)
    VALUES (${userId}, ${opts.truckName ?? 'Test Truck'})
    RETURNING id
  `;
  return { userId, vendorId: row!.id as string };
}

export async function createMenuItem(opts: {
  vendorId: string;
  priceCents: number;
  inStock?: boolean;
  name?: string;
}): Promise<string> {
  const [row] = await sql`
    INSERT INTO menu_items (vendor_id, name, price_cents, in_stock)
    VALUES (${opts.vendorId}, ${opts.name ?? 'Scoop'}, ${opts.priceCents}, ${opts.inStock ?? true})
    RETURNING id
  `;
  return row!.id as string;
}

export async function createRequest(opts: {
  customerId: string;
  lng: number;
  lat: number;
  quantity?: number;
  flavorNote?: string | null;
  status?: 'requested' | 'matched' | 'fulfilled' | 'expired' | 'cancelled';
  matchedVendorId?: string | null;
  expiresAt?: Date | null;
  createdAt?: Date;
}): Promise<string> {
  const expires = opts.expiresAt ? opts.expiresAt.toISOString() : null;
  const created = opts.createdAt ? opts.createdAt.toISOString() : null;
  const [row] = await sql`
    INSERT INTO scoop_requests
      (customer_id, location, quantity, flavor_note, status, matched_vendor_id, expires_at, created_at)
    VALUES (
      ${opts.customerId},
      ST_SetSRID(ST_MakePoint(${opts.lng}, ${opts.lat}), 4326)::geography,
      ${opts.quantity ?? 1},
      ${opts.flavorNote ?? null},
      ${opts.status ?? 'requested'},
      ${opts.matchedVendorId ?? null},
      ${expires}::timestamptz,
      COALESCE(${created}::timestamptz, now())
    )
    RETURNING id
  `;
  return row!.id as string;
}

/** Insert an order directly, for cases that need an explicit status / created_at
 * (date-bounded sales report, refund/receipt seeding) the public createOrder
 * can't set. */
export async function createOrderRaw(opts: {
  requestId: string;
  customerId: string;
  vendorId: string;
  amountCents: number;
  status?: 'pending' | 'paid' | 'fulfilled' | 'cancelled' | 'refunded';
  currency?: string;
  stripeSessionId?: string | null;
  stripePaymentIntentId?: string | null;
  createdAt?: Date;
}): Promise<string> {
  const created = opts.createdAt ? opts.createdAt.toISOString() : null;
  const [row] = await sql`
    INSERT INTO orders
      (request_id, customer_id, vendor_id, amount_cents, currency, status,
       stripe_session_id, stripe_payment_intent_id, created_at)
    VALUES (
      ${opts.requestId}, ${opts.customerId}, ${opts.vendorId}, ${opts.amountCents},
      ${opts.currency ?? 'gbp'}, ${opts.status ?? 'pending'},
      ${opts.stripeSessionId ?? null}, ${opts.stripePaymentIntentId ?? null},
      COALESCE(${created}::timestamptz, now())
    )
    RETURNING id
  `;
  return row!.id as string;
}

/** Read an order's status without going through Drizzle (orders has no geography,
 * but keep all DB reads in tests on the raw client for consistency). */
export async function orderStatus(orderId: string): Promise<string | null> {
  const [row] = await sql`SELECT status FROM orders WHERE id = ${orderId}`;
  return (row?.status as string) ?? null;
}

export async function requestRow(
  requestId: string,
): Promise<{ status: string; matched_vendor_id: string | null } | null> {
  const [row] = await sql`
    SELECT status, matched_vendor_id FROM scoop_requests WHERE id = ${requestId}
  `;
  return (row as { status: string; matched_vendor_id: string | null }) ?? null;
}
