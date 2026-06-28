'use client';

import { useRealtimeStatus } from '@scooproute/realtime/react';

/**
 * Tiny realtime indicator (t33). Renders nothing unless a live connection is up,
 * so it stays invisible when Ably isn't configured.
 */
export function RealtimeStatusDot() {
  const status = useRealtimeStatus();
  if (status !== 'connected') return null;

  return (
    <span className="flex items-center gap-1.5 rounded-full bg-secondary-container px-2.5 py-1 text-label-sm text-on-secondary-container">
      <span className="h-2 w-2 animate-pulse rounded-full bg-secondary" />
      Live
    </span>
  );
}
