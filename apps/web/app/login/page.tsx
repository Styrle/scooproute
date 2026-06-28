import { redirect } from 'next/navigation';
import { auth, signIn } from '@/auth';
import { homeForRole } from '@/lib/roles';
import { Button, Card, CardTitle, CardDescription, Input } from '@scooproute/ui';

export default async function LoginPage() {
  const session = await auth();
  if (session?.user) redirect(homeForRole(session.user.role));

  const googleEnabled = !!process.env.AUTH_GOOGLE_ID && !!process.env.AUTH_GOOGLE_SECRET;
  const emailEnabled = !!process.env.AUTH_RESEND_KEY && !!process.env.EMAIL_FROM;
  const devEnabled = process.env.NODE_ENV !== 'production';

  return (
    <main className="bg-sprinkle mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-md px-margin-mobile py-lg">
      <header className="text-center">
        <p className="text-label-md uppercase tracking-wide text-primary">ScoopRoute</p>
        <h1 className="mt-1 font-heading text-headline-lg text-on-background">Sign in</h1>
      </header>

      {googleEnabled && (
        <form
          action={async () => {
            'use server';
            await signIn('google', { redirectTo: '/' });
          }}
        >
          <Button type="submit" variant="outline" fullWidth size="lg">
            Continue with Google
          </Button>
        </form>
      )}

      {emailEnabled && (
        <Card elevation="flat">
          <CardTitle>Email me a link</CardTitle>
          <CardDescription className="mb-sm">We&apos;ll send a one-time sign-in link.</CardDescription>
          <form
            action={async (formData: FormData) => {
              'use server';
              await signIn('resend', { email: String(formData.get('email')), redirectTo: '/' });
            }}
            className="flex flex-col gap-sm"
          >
            <Input name="email" type="email" required placeholder="you@example.com" aria-label="Email" />
            <Button type="submit" fullWidth>
              Send link
            </Button>
          </form>
        </Card>
      )}

      {!googleEnabled && !emailEnabled && (
        <p className="text-center text-body-md text-on-surface-variant">
          No production sign-in provider is configured yet. Set <code>AUTH_GOOGLE_ID</code>/
          <code>AUTH_GOOGLE_SECRET</code> or the Resend email vars in <code>.env</code>.
        </p>
      )}

      {devEnabled && (
        <Card accent="mint" elevation="flat">
          <CardTitle>Dev login</CardTitle>
          <CardDescription className="mb-sm">
            Local testing only — bypasses real auth. Disabled in production.
          </CardDescription>
          <div className="flex gap-sm">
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
        </Card>
      )}
    </main>
  );
}
