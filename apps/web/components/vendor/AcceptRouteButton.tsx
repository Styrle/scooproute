'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@scooproute/ui';

export interface AcceptRouteButtonProps {
  lng: number;
  lat: number;
  /** Open requests available to reserve; the button hides when there are none. */
  openCount: number;
}

/**
 * t30 — commits the vendor to a zone. Reserves the open requests server-side,
 * then refreshes so the page reflects the new reserved/open split.
 */
export function AcceptRouteButton({ lng, lat, openCount }: AcceptRouteButtonProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (openCount <= 0) return null;

  async function accept() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch('/api/vendor/zones/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lng, lat }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? `Failed (${res.status})`);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not accept this zone.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button fullWidth size="lg" onClick={accept} disabled={pending}>
        {pending
          ? 'Reserving…'
          : `Accept route — reserve ${openCount} ${openCount === 1 ? 'stop' : 'stops'}`}
      </Button>
      {error && <p className="text-label-md text-error">{error}</p>}
    </div>
  );
}
