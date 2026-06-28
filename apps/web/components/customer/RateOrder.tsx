'use client';

import { useState } from 'react';

function Star({ filled }: { filled: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-7 w-7 ${filled ? 'text-cherry' : 'text-outline'}`}
      aria-hidden="true"
    >
      <path
        d="m12 3 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9 6.8 19l1-5.8L3.6 9.1l5.8-.8L12 3Z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * t49 — rate a served scoop. Posts to /api/orders/[id]/review; on success the
 * row collapses to a static star display so a van is rated once per order.
 */
export function RateOrder({ orderId, truckName }: { orderId: string; truckName: string }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(null);

  if (done != null) {
    return (
      <span className="inline-flex items-center gap-1 text-cherry" aria-label={`Rated ${done} of 5`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} filled={n <= done} />
        ))}
      </span>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-full bg-primary/10 px-3 py-1 text-label-md font-semibold text-primary transition-colors hover:bg-primary/20"
      >
        Rate
      </button>
    );
  }

  async function submit() {
    if (busy || rating < 1) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${orderId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating, comment: comment.trim() || undefined }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? `Failed (${res.status})`);
      setDone(typeof data?.rating === 'number' ? data.rating : rating);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your rating.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-2 w-full rounded-2xl bg-surface-container-low p-3">
      <p className="mb-1 text-label-md text-on-surface-variant">How was {truckName}?</p>
      <div
        className="flex items-center text-outline"
        role="radiogroup"
        aria-label="Star rating"
        onMouseLeave={() => setHover(0)}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} star${n === 1 ? '' : 's'}`}
            onMouseEnter={() => setHover(n)}
            onClick={() => setRating(n)}
            className="p-0.5"
          >
            <Star filled={n <= (hover || rating)} />
          </button>
        ))}
      </div>
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        rows={2}
        maxLength={500}
        placeholder="Add a note (optional)"
        className="mt-2 w-full resize-none rounded-xl border border-outline-variant/60 bg-surface px-3 py-2 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-secondary focus:outline-none"
      />
      {error && <p className="mt-1 text-label-sm text-error">{error}</p>}
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={() => void submit()}
          disabled={busy || rating < 1}
          className="rounded-full bg-primary px-4 py-1.5 text-label-md font-semibold text-on-primary transition-opacity disabled:opacity-50"
        >
          {busy ? 'Saving…' : 'Submit'}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-full px-4 py-1.5 text-label-md font-semibold text-on-surface-variant"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
