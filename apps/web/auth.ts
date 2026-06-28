import NextAuth from 'next-auth';
import { DrizzleAdapter } from '@auth/drizzle-adapter';
import Credentials from 'next-auth/providers/credentials';
import Resend from 'next-auth/providers/resend';
import { db, users, accounts, sessions, verificationTokens } from '@scooproute/db';
import { createLogger } from '@scooproute/logger';
import authConfig from './auth.config';
import type { Role } from '@/lib/roles';

const log = createLogger('auth');

const resendEnabled = !!process.env.AUTH_RESEND_KEY && !!process.env.EMAIL_FROM;
// Dev-only, insecure login so role-guarded routing can be exercised without
// provisioning any provider or database. Never enabled in production.
const devLoginEnabled = process.env.NODE_ENV !== 'production';

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: DrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  }),
  session: { strategy: 'jwt' },
  providers: [
    ...authConfig.providers,
    ...(resendEnabled
      ? [Resend({ apiKey: process.env.AUTH_RESEND_KEY!, from: process.env.EMAIL_FROM! })]
      : []),
    ...(devLoginEnabled
      ? [
          Credentials({
            id: 'dev',
            name: 'Dev login',
            credentials: { role: { label: 'Role', type: 'text' } },
            authorize: (creds) => {
              if (process.env.NODE_ENV === 'production') return null;
              const role: Role = creds?.role === 'vendor' ? 'vendor' : 'customer';
              log.warn('dev login used', { role });
              return {
                id: `dev-${role}`,
                name: `Dev ${role}`,
                email: `${role}@scooproute.test`,
                role,
              };
            },
          }),
        ]
      : []),
  ],
});
