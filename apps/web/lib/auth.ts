import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { homeForRole, type Role } from '@/lib/roles';
import { isDemoMode } from '@/lib/demo/mode';
import { demoSession } from '@/lib/demo/session';

/**
 * The caller's session. In demo mode it comes from the demo role cookie rather
 * than Auth.js: there is no provider, no `AUTH_SECRET` and no database to
 * authenticate against, so `auth()` is never invoked (see lib/demo/mode.ts).
 */
export async function getSession() {
  if (isDemoMode()) return demoSession();
  return auth();
}

/** Require any signed-in user; redirects to /login otherwise. */
export async function requireUser() {
  const session = await getSession();
  if (!session?.user) redirect('/login');
  return session.user;
}

/** Require a specific role; sends users to their own home if mismatched (t09). */
export async function requireRole(role: Role) {
  const user = await requireUser();
  if (user.role !== role) redirect(homeForRole(user.role));
  return user;
}
