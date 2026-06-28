'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

/**
 * t48 — withdraw a live or matched request from the History list. On success it
 * refreshes the route so the row re-renders as "Cancelled".
 */
export function CancelRequest({ requestId }: { requestId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/requests/${requestId}/cancel`, { method: 'POST' });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? `Failed (${res.status})`);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel.');
      setBusy(false);
    }
  }

  return (
    <span className="flex flex-col items-end">
      <button
        type="button"
        onClick={() => void cancel()}
        disabled={busy}
        className="text-label-sm font-semibold text-on-surface-variant underline underline-offset-2 transition-colors hover:text-error disabled:opacity-50"
      >
        {busy ? 'Cancelling…' : 'Cancel'}
      </button>
      {error && <span className="text-label-sm text-error">{error}</span>}
    </span>
  );
}
