import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth, signIn } from '@/auth';
import { homeForRole } from '@/lib/roles';
import { SignupWizard } from '@/components/marketing/SignupWizard';

export const metadata = { title: 'Get started · ScoopRoute' };

export default async function SignupPage() {
  const session = await auth();
  if (session?.user) redirect(homeForRole(session.user.role));

  const devEnabled = process.env.NODE_ENV !== 'production';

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

      <div className="mx-auto max-w-5xl px-margin-mobile py-8 md:px-margin-desktop">
        <SignupWizard devEnabled={devEnabled} devContinue={devEnabled ? devContinue : undefined} />
      </div>
    </main>
  );
}
