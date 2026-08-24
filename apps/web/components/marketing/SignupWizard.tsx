'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Button, Input } from '@scooproute/ui';

type Role = 'customer' | 'vendor';
type Step = 'role' | 'details' | 'done';

const STEPS: { key: Step; label: string }[] = [
  { key: 'role', label: 'Role' },
  { key: 'details', label: 'Details' },
  { key: 'done', label: 'Done' },
];

function Stepper({ step }: { step: Step }) {
  const idx = STEPS.findIndex((s) => s.key === step);
  const pct = ((idx + 1) / STEPS.length) * 100;
  return (
    <div className="mx-auto w-full max-w-2xl">
      <div className="mb-2 flex justify-between">
        {STEPS.map((s, i) => (
          <span
            key={s.key}
            className={`text-label-md ${i <= idx ? 'font-semibold text-primary' : 'text-on-surface-variant'}`}
          >
            {s.label}
          </span>
        ))}
      </div>
      <div className="relative h-2.5 rounded-full bg-surface-container-high">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-secondary transition-[width] duration-500"
          style={{ width: `${pct}%` }}
        />
        <span
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 text-base transition-[left] duration-500"
          style={{ left: `${pct}%` }}
          aria-hidden="true"
        >
          🍦
        </span>
      </div>
    </div>
  );
}

function RoleCard({
  role,
  title,
  body,
  icon,
  onPick,
}: {
  role: Role;
  title: string;
  body: string;
  icon: ReactNode;
  onPick: (r: Role) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onPick(role)}
      className="group flex flex-col items-center gap-3 rounded-3xl bg-surface-container-low p-8 text-center shadow-ambient transition-all hover:-translate-y-1 hover:shadow-ambient-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
    >
      <span
        className={`grid h-20 w-20 place-items-center rounded-full ${role === 'customer' ? 'bg-primary-container text-primary' : 'bg-secondary-container text-secondary'}`}
      >
        {icon}
      </span>
      <span className="font-heading text-headline-md font-bold text-on-surface">{title}</span>
      <span className="max-w-xs text-body-md text-on-surface-variant">{body}</span>
    </button>
  );
}

const PersonIcon = (
  <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none">
    <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="2" />
    <path d="M4 20a8 8 0 0 1 16 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);
const TruckIcon = (
  <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none">
    <path d="M3 7h11v8H3zM14 10h4l3 3v2h-7z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    <circle cx="7" cy="18" r="1.8" stroke="currentColor" strokeWidth="2" />
    <circle cx="17" cy="18" r="1.8" stroke="currentColor" strokeWidth="2" />
  </svg>
);

/**
 * d13 sign-up flow: pick a role, fill in details, land on a success step. The
 * details step is a front-end prototype (no credentials/registration backend yet
 * — that's a later task), so on the final step the real entry into the app uses
 * the existing sign-in: the demo entry point when `demo`, a dev-login form when
 * `devEnabled`, otherwise /login.
 */
export function SignupWizard({
  devEnabled,
  devContinue,
  demo = false,
}: {
  devEnabled: boolean;
  devContinue?: (formData: FormData) => Promise<void>;
  /** Demo mode: finish the wizard straight into the chosen surface. */
  demo?: boolean;
}) {
  const [step, setStep] = useState<Step>('role');
  const [role, setRole] = useState<Role>('customer');
  const [name, setName] = useState('');
  const [business, setBusiness] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const canCreate = name.trim() && email.trim() && password.length >= 8;

  return (
    <div className="flex flex-col gap-10">
      <Stepper step={step} />

      {step === 'role' && (
        <section className="text-center">
          <h1 className="font-heading text-headline-lg font-bold text-on-surface md:text-headline-xl">
            Who are you?
          </h1>
          <p className="mt-2 text-body-lg text-on-surface-variant">
            Tell us how you&apos;ll be using ScoopRoute today.
          </p>
          <div className="mx-auto mt-8 grid max-w-3xl gap-5 md:grid-cols-2">
            <RoleCard
              role="customer"
              title="I'm a Customer"
              body="I want to find ice cream trucks and track their real-time routes."
              icon={PersonIcon}
              onPick={(r) => {
                setRole(r);
                setStep('details');
              }}
            />
            <RoleCard
              role="vendor"
              title="I'm a Vendor"
              body="I want to manage my fleet, plan routes, and reach more customers."
              icon={TruckIcon}
              onPick={(r) => {
                setRole(r);
                setStep('details');
              }}
            />
          </div>
        </section>
      )}

      {step === 'details' && (
        <section className="mx-auto w-full max-w-md text-center">
          <h1 className="font-heading text-headline-lg font-bold text-on-surface">A bit about you</h1>
          <p className="mt-2 text-body-md text-on-surface-variant">
            Let&apos;s get your account set up in a scoop.
          </p>
          <div className="mt-6 flex flex-col gap-4 text-left">
            <Input label="Full name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex Vendor" />
            {role === 'vendor' && (
              <Input
                label="Business name"
                value={business}
                onChange={(e) => setBusiness(e.target.value)}
                placeholder="Sweet Wheels Co."
              />
            )}
            <Input
              label="Email address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@sweetwheels.com"
            />
            <Input
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              hint={password && password.length < 8 ? 'Use at least 8 characters.' : undefined}
            />
            <Button size="lg" fullWidth disabled={!canCreate} onClick={() => setStep('done')}>
              Create account
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Button>
            <button
              type="button"
              onClick={() => setStep('role')}
              className="text-label-md text-on-surface-variant hover:text-primary"
            >
              ← Back to role selection
            </button>
          </div>
        </section>
      )}

      {step === 'done' && (
        <section className="mx-auto w-full max-w-md text-center">
          <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-secondary-container text-secondary">
            <svg viewBox="0 0 24 24" className="h-10 w-10" fill="none">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
              <path d="m8 12 2.5 2.5L16 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <h1 className="mt-5 font-heading text-headline-lg font-bold text-on-surface">Sweet success!</h1>
          <p className="mt-2 text-body-md text-on-surface-variant">
            Your account is ready. Get ready for a world of frosty delights and efficient routing.
          </p>

          <div className="mt-7 flex flex-col gap-3">
            {demo ? (
              <a
                href={`/api/demo/enter?role=${role}&next=${
                  role === 'vendor' ? '/vendor/dashboard' : '/map'
                }`}
                className="inline-flex h-14 w-full items-center justify-center rounded-full bg-primary px-8 font-heading text-body-lg font-semibold text-on-primary shadow-ambient transition-shadow hover:shadow-ambient-lg"
              >
                {role === 'vendor' ? 'Go to dashboard' : 'Explore map'}
              </a>
            ) : devEnabled && devContinue ? (
              <form action={devContinue}>
                <input type="hidden" name="role" value={role} />
                <Button type="submit" size="lg" fullWidth>
                  {role === 'vendor' ? 'Go to dashboard' : 'Explore map'}
                </Button>
              </form>
            ) : (
              <Link href="/login">
                <Button size="lg" fullWidth>
                  Continue to sign in
                </Button>
              </Link>
            )}
            <Link
              href="/"
              className="text-label-md text-on-surface-variant hover:text-primary"
            >
              Back to home
            </Link>
          </div>

          {demo && (
            <p className="mt-4 text-label-sm text-on-surface-variant">
              This is a demo deployment — nothing was registered. The button opens the{' '}
              {role === 'vendor' ? 'vendor' : 'customer'} surface with sample data.
            </p>
          )}

          {!demo && !devEnabled && (
            <p className="mt-4 text-label-sm text-on-surface-variant">
              Email + password registration is coming soon — for now, sign in with the options on the
              login page.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
