import type { Role } from '@/lib/roles';

/**
 * The demo "session": a plain, non-httpOnly cookie naming which surface the
 * visitor is looking at. It carries no identity and grants nothing — in demo
 * mode there is no real data behind the guard — so it is deliberately trivial
 * to set, read and clear from either the edge or the server.
 *
 * Kept dependency-free (no `next/headers`, no `next-auth`) so middleware can
 * import it on the edge runtime.
 */
export const DEMO_ROLE_COOKIE = 'sr_demo_role';

/** Demo roles are the two surfaces a visitor can preview. */
export function parseDemoRole(raw: string | undefined | null): Role | null {
  return raw === 'vendor' || raw === 'customer' ? raw : null;
}
