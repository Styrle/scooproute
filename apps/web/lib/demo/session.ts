import { cookies } from 'next/headers';
import type { Session } from 'next-auth';
import type { Role } from '@/lib/roles';
import { isDemoMode } from './mode';
import { DEMO_ROLE_COOKIE, parseDemoRole } from './cookie';
import {
  DEMO_CUSTOMER_EMAIL,
  DEMO_CUSTOMER_ID,
  DEMO_CUSTOMER_NAME,
  DEMO_TRUCK_NAME,
  DEMO_VENDOR_EMAIL,
  DEMO_VENDOR_USER_ID,
} from './fixtures';

/**
 * Server-side reads of the demo session. Auth.js is never invoked in demo mode
 * — no adapter, no database, no `AUTH_SECRET` — so these stand in for `auth()`
 * wherever a page or route needs to know who is looking.
 */

export function demoUser(role: Role): Session['user'] {
  return role === 'vendor'
    ? {
        id: DEMO_VENDOR_USER_ID,
        role,
        name: DEMO_TRUCK_NAME,
        email: DEMO_VENDOR_EMAIL,
        image: null,
      }
    : {
        id: DEMO_CUSTOMER_ID,
        role,
        name: DEMO_CUSTOMER_NAME,
        email: DEMO_CUSTOMER_EMAIL,
        image: null,
      };
}

/** The demo role the visitor picked, or null if they haven't entered the demo. */
export async function readDemoRole(): Promise<Role | null> {
  if (!isDemoMode()) return null;
  const store = await cookies();
  return parseDemoRole(store.get(DEMO_ROLE_COOKIE)?.value);
}

/** A session-shaped object for the current demo role, or null. */
export async function demoSession(): Promise<Session | null> {
  const role = await readDemoRole();
  if (!role) return null;
  return {
    user: demoUser(role),
    expires: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  };
}
