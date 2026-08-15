import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';

/** Reuse Prompt 02's local DB. Override with DATABASE_URL if needed. */
export const DATABASE_URL =
  process.env.DATABASE_URL || 'postgresql://scoop:scoop@localhost:5432/scooproute';

/** The dev-login provider mints these emails (auth.ts). They must exist as real
 * `users` rows for the API (which resolves the session to a user by email). */
export const DEV_CUSTOMER_EMAIL = 'customer@scooproute.test';
export const DEV_VENDOR_EMAIL = 'vendor@scooproute.test';

export const sql = postgres(DATABASE_URL, { max: 4, onnotice: () => {} });

export async function applySchema(): Promise<void> {
  const ddl = readFileSync(fileURLToPath(new URL('../schema.sql', import.meta.url)), 'utf8');
  await sql.unsafe(ddl);
}

export interface BaseIds {
  customerId: string;
  vendorUserId: string;
  vendorProfileId: string;
}

/**
 * Seed the two dev-login users and a priced vendor. The vendor's `location` is
 * deliberately NULL: `getVendorContextByEmail` does a Drizzle *relational* read
 * of vendor_profiles, and a non-null geography read back from vanilla PostGIS
 * (WKB hex, not GeoJSON) throws — see the README note. Menu avg = (300+400)/2 =
 * 350, so a 2-scoop order prices at £7.00.
 */
export async function seedBase(): Promise<BaseIds> {
  const [customer] = await sql`
    INSERT INTO users (name, email, role)
    VALUES ('Sunny Customer', ${DEV_CUSTOMER_EMAIL}, 'customer')
    ON CONFLICT (email) DO UPDATE SET role = 'customer'
    RETURNING id
  `;
  const [vendorUser] = await sql`
    INSERT INTO users (name, email, role)
    VALUES ('Cone Wanderer', ${DEV_VENDOR_EMAIL}, 'vendor')
    ON CONFLICT (email) DO UPDATE SET role = 'vendor'
    RETURNING id
  `;
  const [profile] = await sql`
    INSERT INTO vendor_profiles (user_id, truck_name, is_online)
    VALUES (${vendorUser!.id}, 'The Whippy Wagon', false)
    ON CONFLICT (user_id) DO UPDATE SET truck_name = 'The Whippy Wagon'
    RETURNING id
  `;
  const vendorProfileId = profile!.id as string;

  await sql`DELETE FROM menu_items WHERE vendor_id = ${vendorProfileId}`;
  await sql`
    INSERT INTO menu_items (vendor_id, name, price_cents, in_stock) VALUES
      (${vendorProfileId}, 'Vanilla 99', 300, true),
      (${vendorProfileId}, 'Strawberry Swirl', 400, true)
  `;

  return {
    customerId: customer!.id as string,
    vendorUserId: vendorUser!.id as string,
    vendorProfileId,
  };
}

/** Wipe per-test transactional state, keeping the seeded users/vendor/menu. */
export async function clearTransactions(): Promise<void> {
  await sql.unsafe('TRUNCATE reviews, orders, scoop_requests, favourites RESTART IDENTITY CASCADE');
}

/** Seed a request already matched to the dev vendor, so PayPrompt surfaces it. */
export async function createMatchedRequest(opts: {
  customerId: string;
  vendorProfileId: string;
  lng: number;
  lat: number;
  quantity?: number;
  flavorNote?: string;
}): Promise<string> {
  const [row] = await sql`
    INSERT INTO scoop_requests
      (customer_id, location, quantity, flavor_note, status, matched_vendor_id, expires_at)
    VALUES (
      ${opts.customerId},
      ST_SetSRID(ST_MakePoint(${opts.lng}, ${opts.lat}), 4326)::geography,
      ${opts.quantity ?? 2},
      ${opts.flavorNote ?? null},
      'matched',
      ${opts.vendorProfileId},
      now() + interval '30 minutes'
    )
    RETURNING id
  `;
  return row!.id as string;
}

/** Seed a plain live (status='requested') demand pin — used for the vendor
 * accept→complete flow. */
export async function createLiveRequest(opts: {
  customerId: string;
  lng: number;
  lat: number;
  quantity?: number;
}): Promise<string> {
  const [row] = await sql`
    INSERT INTO scoop_requests (customer_id, location, quantity, status, expires_at)
    VALUES (
      ${opts.customerId},
      ST_SetSRID(ST_MakePoint(${opts.lng}, ${opts.lat}), 4326)::geography,
      ${opts.quantity ?? 1},
      'requested',
      now() + interval '30 minutes'
    )
    RETURNING id
  `;
  return row!.id as string;
}

export async function getOrderByRequest(
  requestId: string,
): Promise<{ id: string; status: string } | null> {
  const [row] = await sql`SELECT id, status FROM orders WHERE request_id = ${requestId}`;
  return row ? { id: row.id as string, status: row.status as string } : null;
}

export async function getRequestStatus(requestId: string): Promise<string | null> {
  const [row] = await sql`SELECT status FROM scoop_requests WHERE id = ${requestId}`;
  return (row?.status as string) ?? null;
}

export async function closeDb(): Promise<void> {
  await sql.end({ timeout: 5 });
}
