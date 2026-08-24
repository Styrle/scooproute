import Link from 'next/link';
import { redirect } from 'next/navigation';
import { signIn } from '@/auth';
import { getSession } from '@/lib/auth';
import { homeForRole } from '@/lib/roles';
import { isDemoMode } from '@/lib/demo/mode';
import { DemoEntry } from '@/components/demo/DemoEntry';
import { SignupWizard } from '@/components/marketing/SignupWizard';

export const metadata = { title: 'Get started · ScoopRoute' };

export default async function SignupPage() {
  const session = await getSession();
  if (session?.user) redirect(homeForRole(session.user.role));

  const demo = isDemoMode();
  const devEnabled = !demo && process.env.NODE_ENV !== 'production';

  // Dev-only: the success step enters the app via dev-login as the chosen role.
  // Real credentials/registration is a later backend task.
  async function devContinue(formData: FormData) {
    'use server';
    const role = formData.get('role') === 'vendor' ? 'vendor' : 'customer';
    await signIn('dev', {
      role,
      redirectTo: role === 'vendor' ? '/vendor/dashboard' : '/map',
    });
  }

  return (
    <main className="bg-sprinkle min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-margin-mobile py-5 md:px-margin-desktop">
        <Link href="/" className="font-heading text-headline-md font-bold text-primary">
          ScoopRoute
        </Link>
        <p className="text-label-md text-on-surface-variant">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Login
          </Link>
        </p>
      </header>

      <div className="mx-auto flex max-w-5xl flex-col gap-8 px-margin-mobile py-8 md:px-margin-desktop">
        {/* Demo deployments offer a shortcut past the (prototype) wizard. */}
        <div className="mx-auto w-full max-w-md">
          <DemoEntry />
        </div>
        <SignupWizard
          devEnabled={devEnabled}
          devContinue={devEnabled ? devContinue : undefined}
          demo={demo}
        />
      </div>
    </main>
  );
}
