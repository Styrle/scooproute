import { eq } from 'drizzle-orm';
import { db, users } from '@scooproute/db';
import { isDemoMode } from '@/lib/demo/mode';
import { DEMO_CUSTOMER_ID, DEMO_VENDOR_EMAIL, DEMO_VENDOR_USER_ID } from '@/lib/demo/fixtures';

/**
 * Resolve a signed-in session to a real `users` row id by email — the mapping
 * the whole API uses, since OAuth/email users get their row from the Auth.js
 * adapter and dev-login maps onto a seeded user. Returns `null` when no row
 * matches (a dev-login user against an unseeded database, say).
 *
 * The vendor equivalent is `getVendorContextByEmail` in lib/vendor/profile.ts,
 * which also resolves the truck profile.
 */
export async function getUserIdByEmail(email: string): Promise<string | null> {
  if (isDemoMode()) {
    return email === DEMO_VENDOR_EMAIL ? DEMO_VENDOR_USER_ID : DEMO_CUSTOMER_ID;
  }
  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  return user?.id ?? null;
}
