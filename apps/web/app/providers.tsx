'use client';

import type { ReactNode } from 'react';
import { RealtimeProvider } from '@scooproute/realtime/react';
import { ServiceWorkerRegister } from '@/components/pwa/ServiceWorkerRegister';
import { InstallPrompt } from '@/components/pwa/InstallPrompt';

/** App-wide client providers. Realtime stays dormant until configured (t33). */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <RealtimeProvider>
      <ServiceWorkerRegister />
      {children}
      <InstallPrompt />
    </RealtimeProvider>
  );
}
