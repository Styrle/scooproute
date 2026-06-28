import NextAuth from 'next-auth';
import authConfig from './auth.config';

// Edge middleware uses the adapter-free config; the `authorized` callback in
// auth.config.ts decides access and role-based redirects (t09).
const { auth } = NextAuth(authConfig);

export default auth;

export const config = {
  matcher: ['/vendor/:path*', '/map/:path*'],
};
