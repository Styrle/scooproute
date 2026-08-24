import type { NextAuthConfig } from 'next-auth';
import Google from 'next-auth/providers/google';
import { NextResponse } from 'next/server';
import { CUSTOMER_PREFIXES, VENDOR_PREFIX, type Role } from '@/lib/roles';

const googleEnabled = !!process.env.AUTH_GOOGLE_ID && !!process.env.AUTH_GOOGLE_SECRET;

/**
 * Edge-safe base config. Used directly by middleware (no adapter, no DB, no
 * Node-only providers) and spread into the full Node config in `auth.ts`.
 */
export default {
  // Auth.js only auto-trusts the Host header on platforms it recognises
  // (Vercel, Netlify, Cloudflare Pages). A Worker is none of those, so without
  // this every auth request fails with `UntrustedHost` and sign-in breaks.
  // Cloudflare terminates TLS and sets Host for your own hostnames, so the
  // header is trustworthy here. Set AUTH_URL to pin an exact origin if you'd
  // rather not rely on that.
  trustHost: true,
  pages: { signIn: '/login' },
  providers: googleEnabled
    ? [
        Google({
          clientId: process.env.AUTH_GOOGLE_ID!,
          clientSecret: process.env.AUTH_GOOGLE_SECRET!,
          allowDangerousEmailAccountLinking: true,
        }),
      ]
    : [],
  callbacks: {
    // Runs in Node at sign-in (`user` present); the adapter user carries `role`.
    jwt({ token, user }) {
      if (user) token.role = (user as { role?: Role }).role ?? 'customer';
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? session.user.id;
        session.user.role = (token.role as Role) ?? 'customer';
      }
      return session;
    },
    // Edge route guard (t09). Returns true/false (false → sign-in page) or a redirect.
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const role = auth?.user?.role;
      const isLoggedIn = !!auth?.user;

      const inVendor = pathname === VENDOR_PREFIX || pathname.startsWith(`${VENDOR_PREFIX}/`);
      const inCustomer = CUSTOMER_PREFIXES.some(
        (p) => pathname === p || pathname.startsWith(`${p}/`),
      );

      if (!inVendor && !inCustomer) return true; // public route
      if (!isLoggedIn) return false; // → redirect to /login

      if (inVendor && role !== 'vendor') {
        return NextResponse.redirect(new URL('/map', request.nextUrl));
      }
      if (inCustomer && role !== 'customer') {
        return NextResponse.redirect(new URL('/vendor/dashboard', request.nextUrl));
      }
      return true;
    },
  },
} satisfies NextAuthConfig;
