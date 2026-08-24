import Link from 'next/link';
import { redirect } from 'next/navigation';
import { signIn } from '@/auth';
import { getSession } from '@/lib/auth';
import { homeForRole } from '@/lib/roles';
import { isDemoMode } from '@/lib/demo/mode';
import { DemoEntry } from '@/components/demo/DemoEntry';
import { Button, Input } from '@scooproute/ui';

export const metadata = { title: 'Login · ScoopRoute' };

/**
 * d11 split-layout sign-in. Faithful to the mockup (brand hero panel + "Welcome
 * Back" form), wired to the project's real Auth.js providers: Google OAuth, a
 * passwordless email magic link, and dev-login. There's no password provider
 * yet, so the form is passwordless rather than shipping a dead password field.
 *
 * In demo mode the real providers are hidden entirely — none of them can work
 * without a secret and a database — and the page becomes the demo's front door.
 */
export default async function LoginPage() {
  const session = await getSession();
  if (session?.user) redirect(homeForRole(session.user.role));

  const demo = isDemoMode();
  const googleEnabled = !demo && !!process.env.AUTH_GOOGLE_ID && !!process.env.AUTH_GOOGLE_SECRET;
  const emailEnabled = !demo && !!process.env.AUTH_RESEND_KEY && !!process.env.EMAIL_FROM;
  const devEnabled = !demo && process.env.NODE_ENV !== 'production';

  return (
    <main className="min-h-dvh bg-surface-container-low p-3 md:p-6">
      <div className="mx-auto grid min-h-[calc(100dvh-1.5rem)] max-w-6xl overflow-hidden rounded-3xl shadow-ambient-lg md:grid-cols-2">
        {/* Brand hero panel */}
        <aside className="relative hidden flex-col justify-end bg-gradient-to-br from-secondary-container via-primary-container to-primary p-10 md:flex">
          <div className="bg-sprinkle pointer-events-none absolute inset-0 opacity-30" aria-hidden="true" />
          <div className="relative rounded-3xl bg-surface/55 p-7 backdrop-blur-md">
            <span className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-surface text-3xl shadow-ambient">
              🍦
            </span>
            <h2 className="font-heading text-headline-lg font-bold text-on-surface">
              Deliver smiles, one scoop at a time.
            </h2>
            <p className="mt-3 text-body-md text-on-surface-variant">
              ScoopRoute helps you optimise your vending routes with delightful precision. Ready to
              hit the road?
            </p>
          </div>
        </aside>

        {/* Sign-in form */}
        <section className="flex flex-col justify-center gap-6 bg-surface px-6 py-10 sm:px-10">
          <div>
            <p className="font-heading text-label-md uppercase tracking-wide text-primary md:hidden">
              ScoopRoute
            </p>
            <h1 className="mt-1 font-heading text-headline-lg font-bold text-on-background">
              Welcome back
            </h1>
            <p className="mt-1 text-body-md text-on-surface-variant">
              Log in to manage your sweet routes and inventory.
            </p>
          </div>

          {emailEnabled && (
            <form
              action={async (formData: FormData) => {
                'use server';
                await signIn('resend', { email: String(formData.get('email')), redirectTo: '/' });
              }}
              className="flex flex-col gap-3"
            >
              <Input
                name="email"
                type="email"
                required
                label="Email address"
                placeholder="name@sweetwheels.com"
              />
              <p className="text-label-sm text-on-surface-variant">
                We&apos;ll email you a secure sign-in link — no password to remember.
              </p>
              <Button type="submit" size="lg" fullWidth>
                Log in
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Button>
            </form>
          )}

          <DemoEntry />

          {!demo && (googleEnabled || !emailEnabled) && (
            <>
              {emailEnabled && (
                <div className="flex items-center gap-3 text-label-sm uppercase tracking-wide text-on-surface-variant">
                  <span className="h-px flex-1 bg-outline-variant/60" />
                  Or continue with
                  <span className="h-px flex-1 bg-outline-variant/60" />
                </div>
              )}
              {googleEnabled ? (
                <form
                  action={async () => {
                    'use server';
                    await signIn('google', { redirectTo: '/' });
                  }}
                >
                  <Button type="submit" variant="outline" size="lg" fullWidth>
                    Continue with Google
                  </Button>
                </form>
              ) : (
                !emailEnabled && (
                  <p className="rounded-2xl bg-surface-container-low px-4 py-3 text-body-md text-on-surface-variant">
                    No production sign-in provider is configured yet. Set{' '}
                    <code>AUTH_GOOGLE_ID</code>/<code>AUTH_GOOGLE_SECRET</code> or the Resend email
                    vars in <code>.env</code>.
                  </p>
                )
              )}
            </>
          )}

          {devEnabled && (
            <div className="rounded-2xl border border-secondary/40 bg-secondary-container/30 p-4">
              <p className="font-heading text-label-md font-semibold text-on-secondary-container">
                Dev login
              </p>
              <p className="mb-3 text-label-sm text-on-surface-variant">
                Local testing only — bypasses real auth. Disabled in production.
              </p>
              <div className="flex gap-3">
                <form
                  action={async () => {
                    'use server';
                    await signIn('dev', { role: 'customer', redirectTo: '/map' });
                  }}
                  className="flex-1"
                >
                  <Button type="submit" variant="secondary" fullWidth>
                    As customer
                  </Button>
                </form>
                <form
                  action={async () => {
                    'use server';
                    await signIn('dev', { role: 'vendor', redirectTo: '/vendor/dashboard' });
                  }}
                  className="flex-1"
                >
                  <Button type="submit" variant="secondary" fullWidth>
                    As vendor
                  </Button>
                </form>
              </div>
            </div>
          )}

          <p className="text-center text-body-md text-on-surface-variant">
            Don&apos;t have an account?{' '}
            <Link href="/signup" className="font-semibold text-primary hover:underline">
              Start vending
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
