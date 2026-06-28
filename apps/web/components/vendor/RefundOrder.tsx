'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

/**
 * t48 — vendor refunds a paid order. Confirms first (it reverses real money when
 * Stripe is live), then posts to the refund route and refreshes the list.
 */
export function RefundOrder({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refund() {
    if (busy) return;
    if (!window.confirm('Refund this order in full?')) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/vendor/orders/${orderId}/refund`, { method: 'POST' });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? `Failed (${res.status})`);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not refund.');
      setBusy(false);
    }
  }

  return (
    <span className="flex flex-col items-end">
      <button
        type="button"
        onClick={() => void refund()}
        disabled={busy}
        className="rounded-full border border-outline-variant/70 px-3 py-1 text-label-sm font-semibold text-on-surface-variant transition-colors hover:border-error hover:text-error disabled:opacity-50"
      >
        {busy ? 'Refunding…' : 'Refund'}
      </button>
      {error && <span className="text-label-sm text-error">{error}</span>}
    </span>
  );
}
