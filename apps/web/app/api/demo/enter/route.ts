import { NextResponse } from 'next/server';
import { createLogger } from '@scooproute/logger';
import { homeForRole } from '@/lib/roles';
import { isDemoMode } from '@/lib/demo/mode';
import { DEMO_ROLE_COOKIE, parseDemoRole } from '@/lib/demo/cookie';

export const runtime = 'nodejs';

const log = createLogger('api/demo/enter');

/**
 * Enter the demo as a role: sets the demo cookie and drops the visitor on that
 * surface. A GET so the entry points can be plain links (no JavaScript, no
 * form action), which is what makes "just send them the URL" work.
 *
 * Returns 404 outside demo mode, so a live deployment has no such endpoint.
 */
export async function GET(req: Request) {
  if (!isDemoMode()) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const url = new URL(req.url);
  const role = parseDemoRole(url.searchParams.get('role'));
  if (!role) return NextResponse.json({ error: 'Unknown demo role' }, { status: 400 });

  // Only same-site paths — never let a query param bounce a visitor off-site.
  const requested = url.searchParams.get('next');
  const target =
    requested && requested.startsWith('/') && !requested.startsWith('//')
      ? requested
      : homeForRole(role);

  const res = NextResponse.redirect(new URL(target, url.origin));
  res.cookies.set(DEMO_ROLE_COOKIE, role, {
    path: '/',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 7,
  });
  log.info('demo entered', { role, target });
  return res;
}
