'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@scooproute/ui';

interface Payable {
  requestId: string;
  quantity: number;
  vendorId: string;
  truckName: string;
  amountCents: number;
}

function gbp(cents: number): string {
  return `£${(cents / 100).toFixed(2)}`;
}

/**
 * t43/t44 — when a van has accepted the customer's request, this surfaces a
 * "pay for your scoop" prompt. Paying creates an order and redirects to Stripe
 * Checkout; without Stripe configured it falls back to a dev "simulate payment"
 * so the lifecycle is exercisable. Polls so it appears shortly after a match,
 * and clears once paid.
 */
export function PayPrompt() {
  const [payable, setPayable] = useState<Payable[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/orders/payable');
      if (!res.ok) return;
      const data = (await res.json()) as { payable?: Payable[] };
      setPayable(data.payable ?? []);
    } catch {
      /* keep last */
    }
  }, []);

  useEffect(() => {
    void refresh();
    const id = setInterval(refresh, 15_000);
    return () => clearInterval(id);
  }, [refresh]);

  const item = payable[0];
  if (!item) return null;

  async function pay() {
    if (busy || !item) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId: item.requestId }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? `Failed (${res.status})`);

      if (data.url) {
        // Stripe Checkout (hosted).
        window.location.href = data.url as string;
        return;
      }
      if (data.configured === false && data.orderId) {
        // Dev fallback: simulate the payment, then refresh.
        await fetch(`/api/orders/${data.orderId}/dev-confirm`, { method: 'POST' });
        await refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start payment.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="absolute inset-x-0 bottom-24 z-30 px-margin-mobile">
      <div className="flex items-center gap-3 rounded-2xl bg-secondary-container px-4 py-3 text-on-secondary-container shadow-ambient-lg">
        <div className="min-w-0 flex-1">
          <p className="font-heading text-body-md font-semibold">
            {item.truckName} accepted your scoop
          </p>
          <p className="text-label-md">
            {item.quantity} {item.quantity === 1 ? 'scoop' : 'scoops'} · {gbp(item.amountCents)}
          </p>
          {error && <p className="text-label-sm text-error">{error}</p>}
        </div>
        <Button size="sm" onClick={() => void pay()} disabled={busy}>
          {busy ? 'Starting…' : `Pay ${gbp(item.amountCents)}`}
        </Button>
      </div>
    </div>
  );
}
