import { eq } from 'drizzle-orm';
import { db, users, vendorProfiles, type VendorProfile } from '@scooproute/db';

export interface VendorContext {
  userId: string;
  profile: VendorProfile | null;
}

/**
 * Resolve a signed-in vendor (by email, like the rest of the API) to their
 * `users` row and `vendor_profiles` row. Returns `null` when there's no matching
 * user; `profile` is `null` when the user exists but has no truck profile yet.
 */
export async function getVendorContextByEmail(email: string): Promise<VendorContext | null> {
  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user) return null;
  const profile = await db.query.vendorProfiles.findFirst({
    where: eq(vendorProfiles.userId, user.id),
  });
  return { userId: user.id, profile: profile ?? null };
}
