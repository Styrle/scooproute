'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@scooproute/ui';

export interface CompleteStopButtonProps {
  lng: number;
  lat: number;
  /** Requests reserved to this vendor here; the button hides when there are none. */
  reservedCount: number;
}

/**
 * t40 — marks a reserved stop complete. Flips the vendor's matched requests in
 * this zone to fulfilled, then settles into a cherry-red "done" state with a
 * checkmark (DESIGN.md), and refreshes so the queue/reserved counts update.
 */
export function CompleteStopButton({ lng, lat, reservedCount }: CompleteStopButtonProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (reservedCount <= 0 && done === null) return null;

  async function complete() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch('/api/vendor/zones/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lng, lat }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? `Failed (${res.status})`);
      }
      const data = (await res.json()) as { completed: number };
      setDone(data.completed);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete this stop.');
    } finally {
      setPending(false);
    }
  }

  if (done !== null) {
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-error px-4 py-3 text-on-error">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-on-error/20">
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none">
            <path
              d="m5 13 4 4L19 7"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <p className="font-heading text-body-md font-semibold">
          Stop complete — {done} {done === 1 ? 'request' : 'requests'} served
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Button variant="secondary" fullWidth size="lg" onClick={complete} disabled={pending}>
        {pending
          ? 'Completing…'
          : `Mark stop complete — ${reservedCount} ${reservedCount === 1 ? 'request' : 'requests'}`}
      </Button>
      {error && <p className="text-label-md text-error">{error}</p>}
    </div>
  );
}
