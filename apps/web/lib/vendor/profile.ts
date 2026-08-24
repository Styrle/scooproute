import { eq } from 'drizzle-orm';
import { db, users, vendorProfiles, type VendorProfile } from '@scooproute/db';
import { isDemoMode } from '@/lib/demo/mode';
import { DEMO_VENDOR_USER_ID } from '@/lib/demo/fixtures';
import { getDemoProfile } from '@/lib/demo/store';

export interface VendorContext {
  userId: string;
  profile: VendorProfile | null;
}

/**
 * Resolve a signed-in vendor (by email, like the rest of the API) to their
 * `users` row and `vendor_profiles` row. Returns `null` when there's no matching
 * user; `profile` is `null` when the user exists but has no truck profile yet.
 *
 * In demo mode this resolves to the demo truck without touching the database —
 * every vendor page and route funnels through here, so that one branch is what
 * lets the whole vendor surface render with no connection.
 */
export async function getVendorContextByEmail(email: string): Promise<VendorContext | null> {
  if (isDemoMode()) {
    return { userId: DEMO_VENDOR_USER_ID, profile: getDemoProfile() };
  }
  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user) return null;
  const profile = await db.query.vendorProfiles.findFirst({
    where: eq(vendorProfiles.userId, user.id),
  });
  return { userId: user.id, profile: profile ?? null };
}
