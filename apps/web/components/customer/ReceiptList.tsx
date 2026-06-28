import type { Receipt } from '@scooproute/db';
import { RateOrder } from './RateOrder';

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex text-cherry" aria-label={`Rated ${rating} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
          <path
            d="m12 3 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9 6.8 19l1-5.8L3.6 9.1l5.8-.8L12 3Z"
            fill={n <= rating ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      ))}
    </span>
  );
}

function gbp(cents: number, currency: string): string {
  const symbol = currency.toLowerCase() === 'gbp' ? '£' : '';
  return `${symbol}${(cents / 100).toFixed(2)}`;
}

function when(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const STATUS: Record<Receipt['status'], { label: string; cls: string }> = {
  pending: { label: 'Confirming', cls: 'bg-tertiary-container text-on-tertiary-container' },
  paid: { label: 'Paid', cls: 'bg-secondary-container text-on-secondary-container' },
  fulfilled: { label: 'Served', cls: 'bg-error/10 text-error' },
  cancelled: { label: 'Cancelled', cls: 'bg-surface-container-high text-on-surface-variant' },
  refunded: { label: 'Refunded', cls: 'bg-surface-container-high text-on-surface-variant' },
};

/** t47 — a customer's order receipts: their durable purchase record. */
export function ReceiptList({ receipts }: { receipts: Receipt[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {receipts.map((r) => {
        const s = STATUS[r.status];
        return (
          <li
            key={r.orderId}
            className="flex flex-wrap items-center gap-3 rounded-2xl bg-surface-container-lowest px-3 py-3"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-secondary-container font-heading text-label-md text-on-secondary-container">
              {r.truckName.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-heading text-body-md font-semibold text-on-surface">
                {r.truckName}
              </p>
              <p className="truncate text-label-sm text-on-surface-variant">
                {r.flavorNote ?? `${r.quantity} ${r.quantity === 1 ? 'scoop' : 'scoops'}`} ·{' '}
                {when(r.createdAt)}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <span className="font-heading text-body-md font-semibold text-on-surface">
                {gbp(r.amountCents, r.currency)}
              </span>
              <span className={`rounded-full px-2.5 py-0.5 text-label-sm font-semibold ${s.cls}`}>
                {s.label}
              </span>
            </div>
            {(r.reviewable || r.rating != null) && (
              <div className="flex w-full justify-end">
                {r.rating != null ? (
                  <Stars rating={r.rating} />
                ) : (
                  <RateOrder orderId={r.orderId} truckName={r.truckName} />
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
