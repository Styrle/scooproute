'use client';

import type { ReactNode } from 'react';
import { RealtimeProvider } from '@scooproute/realtime/react';

/** App-wide client providers. Realtime stays dormant until configured (t33). */
export function Providers({ children }: { children: ReactNode }) {
  return <RealtimeProvider>{children}</RealtimeProvider>;
}
