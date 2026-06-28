'use client';

import { useState } from 'react';
import { useVendorShift } from './ShiftContext';

/**
 * t24 — availability toggle. Optimistically flips shared shift state, POSTs to
 * /api/vendor/presence, and rolls back on failure. Going online also starts
 * location broadcasting via VanBroadcaster (t34), which reads the same state.
 */
export function PresenceToggle() {
  const { online, setOnline, hasProfile } = useVendorShift();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    if (pending || !hasProfile) return;
    const next = !online;
    setOnline(next);
    setPending(true);
    setError(null);
    try {
      const res = await fetch('/api/vendor/presence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ online: next }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? `Failed (${res.status})`);
      }
    } catch (err) {
      setOnline(!next); // roll back
      setError(err instanceof Error ? err.message : 'Could not update.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      {error && <span className="hidden text-label-md text-error sm:inline">{error}</span>}
      <button
        type="button"
        onClick={toggle}
        disabled={pending || !hasProfile}
        role="switch"
        aria-checked={online}
        aria-label={online ? 'Go offline' : 'Go online'}
        title={hasProfile ? undefined : 'Create a vendor profile first'}
        className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-label-md transition-colors disabled:opacity-50 ${
          online
            ? 'border-secondary/40 bg-secondary-container text-on-secondary-container'
            : 'border-outline-variant bg-surface-container-low text-on-surface-variant'
        }`}
      >
        <span
          className={`h-2.5 w-2.5 rounded-full ${online ? 'bg-secondary' : 'bg-outline'} ${
            pending ? 'animate-pulse' : ''
          }`}
        />
        {online ? 'Online' : 'Offline'}
      </button>
    </div>
  );
}
