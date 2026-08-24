import NextAuth from 'next-auth';
import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';
import authConfig from './auth.config';
import { CUSTOMER_PREFIXES, VENDOR_PREFIX, homeForRole } from '@/lib/roles';
import { isDemoMode } from '@/lib/demo/mode';
import { DEMO_ROLE_COOKIE, parseDemoRole } from '@/lib/demo/cookie';

// Edge middleware uses the adapter-free config; the `authorized` callback in
// auth.config.ts decides access and role-based redirects (t09).
const { auth } = NextAuth(authConfig);

type EdgeMiddleware = (req: NextRequest, ev: NextFetchEvent) => Promise<Response> | Response;
const authMiddleware = auth as unknown as EdgeMiddleware;

/**
 * Demo-mode guard. Mirrors the role routing of the real `authorized` callback,
 * but reads the demo role cookie instead of a session — Auth.js is never called,
 * so a demo deployment needs no secret, provider or database. Visitors without a
 * demo role land on /login, which offers the two "view the demo" entry points.
 */
function demoGuard(req: NextRequest): NextResponse {
  const { pathname } = req.nextUrl;
  const role = parseDemoRole(req.cookies.get(DEMO_ROLE_COOKIE)?.value);
  if (!role) return NextResponse.redirect(new URL('/login', req.nextUrl));

  const inVendor = pathname === VENDOR_PREFIX || pathname.startsWith(`${VENDOR_PREFIX}/`);
  const inCustomer = CUSTOMER_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if ((inVendor && role !== 'vendor') || (inCustomer && role !== 'customer')) {
    return NextResponse.redirect(new URL(homeForRole(role), req.nextUrl));
  }
  return NextResponse.next();
}

export default function middleware(req: NextRequest, ev: NextFetchEvent) {
  return isDemoMode() ? demoGuard(req) : authMiddleware(req, ev);
}

export const config = {
  matcher: ['/vendor/:path*', '/map/:path*'],
};
