'use client';

import { useState } from 'react';
import { Button } from '@scooproute/ui';
import { VendorNav } from './VendorNav';
import { PresenceToggle } from './PresenceToggle';
import { RealtimeStatusDot } from './RealtimeStatusDot';
import { VendorShiftProvider } from './ShiftContext';
import { VanBroadcaster } from './VanBroadcaster';
import { PresenceHeartbeat } from './PresenceHeartbeat';

export interface VendorShellProps {
  truckName: string;
  initialOnline: boolean;
  hasProfile: boolean;
  vendorId: string | null;
  signOutAction: () => Promise<void>;
  children: React.ReactNode;
}

function Brand() {
  return (
    <div>
      <p className="font-heading text-headline-md text-on-surface">ScoopRoute</p>
      <p className="mt-0.5 text-label-md text-on-surface-variant">Vendor portal</p>
    </div>
  );
}

function SignOut({ action }: { action: () => Promise<void> }) {
  return (
    <form action={action}>
      <Button type="submit" variant="ghost" size="sm">
        Sign out
      </Button>
    </form>
  );
}

/**
 * t23 — vendor portal shell. Desktop gets a persistent sidebar; below `md` the
 * sidebar collapses into a slide-over drawer reached from the header. The
 * presence toggle (t24) lives in the header so availability is always one tap
 * away. Shift state is shared (t34) so going online starts the van broadcaster.
 */
export function VendorShell({
  truckName,
  initialOnline,
  hasProfile,
  vendorId,
  signOutAction,
  children,
}: VendorShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <VendorShiftProvider initialOnline={initialOnline} hasProfile={hasProfile} vendorId={vendorId}>
      <div className="flex min-h-dvh bg-surface">
        {/* Persistent sidebar (desktop) */}
        <aside className="hidden w-64 shrink-0 flex-col border-r border-outline-variant/60 bg-surface-container-low p-md md:flex">
          <Brand />
          <div className="mt-lg flex-1">
            <VendorNav />
          </div>
          <SignOut action={signOutAction} />
        </aside>

        {/* Mobile drawer */}
        {drawerOpen && (
          <div className="fixed inset-0 z-40 md:hidden">
            <div
              className="absolute inset-0 bg-choc/30"
              onClick={() => setDrawerOpen(false)}
              aria-hidden
            />
            <div className="absolute inset-y-0 left-0 flex w-64 flex-col bg-surface-container-low p-md shadow-ambient-lg">
              <Brand />
              <div className="mt-lg flex-1">
                <VendorNav onNavigate={() => setDrawerOpen(false)} />
              </div>
              <SignOut action={signOutAction} />
            </div>
          </div>
        )}

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center gap-3 border-b border-outline-variant/60 bg-surface px-margin-mobile py-3 md:px-margin-desktop">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="grid h-10 w-10 place-items-center rounded-lg text-on-surface-variant hover:bg-surface-container md:hidden"
            >
              <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none">
                <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>

            <p className="min-w-0 flex-1 truncate font-heading text-headline-md text-on-surface">
              {truckName}
            </p>

            <RealtimeStatusDot />
            <PresenceToggle />
          </header>

          <main className="min-h-0 flex-1">{children}</main>
        </div>
      </div>

      {/* Broadcasts live location while online (t34). */}
      <VanBroadcaster />
      {/* Keeps presence fresh while online, independent of GPS (t41). */}
      <PresenceHeartbeat />
    </VendorShiftProvider>
  );
}
