import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { homeForRole, type Role } from '@/lib/roles';

export async function getSession() {
  return auth();
}

/** Require any signed-in user; redirects to /login otherwise. */
export async function requireUser() {
  const session = await auth();
  if (!session?.user) redirect('/login');
  return session.user;
}

/** Require a specific role; sends users to their own home if mismatched (t09). */
export async function requireRole(role: Role) {
  const user = await requireUser();
  if (user.role !== role) redirect(homeForRole(user.role));
  return user;
}
