'use client';

import { useEffect, useState } from 'react';
import { Button, Chip } from '@scooproute/ui';
import { FLAVOURS } from '@/lib/flavours';

export interface RequestSheetProps {
  open: boolean;
  submitting: boolean;
  error: string | null;
  /** Favourite flavours to pre-select each time the sheet opens (t21). */
  initialFlavours?: string[];
  onClose: () => void;
  onSubmit: (data: { quantity: number; flavours: string[] }) => void;
}

const stepBtn =
  'grid h-11 w-11 place-items-center rounded-full border border-outline-variant text-headline-md ' +
  'text-on-surface transition-transform active:scale-95 disabled:opacity-40';

export function RequestSheet({
  open,
  submitting,
  error,
  initialFlavours,
  onClose,
  onSubmit,
}: RequestSheetProps) {
  const [quantity, setQuantity] = useState(1);
  const [flavours, setFlavours] = useState<Set<string>>(new Set());

  // Pre-select favourites each time the sheet opens (t21 quick re-request).
  useEffect(() => {
    if (open) setFlavours(new Set(initialFlavours ?? []));
  }, [open, initialFlavours]);

  if (!open) return null;

  const toggle = (f: string) =>
    setFlavours((prev) => {
      const next = new Set(prev);
      if (next.has(f)) next.delete(f);
      else next.add(f);
      return next;
    });

  return (
    <>
      <div
        className="absolute inset-0 z-10 bg-choc/20"
        onClick={submitting ? undefined : onClose}
        aria-hidden
      />
      <div
        role="dialog"
        aria-label="Request a scoop"
        className="absolute inset-x-0 bottom-0 z-20 animate-squish-in rounded-t-2xl bg-surface p-md shadow-ambient-lg"
      >
        <div className="mx-auto mb-md h-1 w-10 rounded-full bg-outline-variant" />
        <h2 className="font-heading text-headline-md text-on-surface">Request a scoop here</h2>
        <p className="mt-1 text-body-md text-on-surface-variant">
          A nearby van will see your pin at the map centre.
        </p>

        <p className="mt-md text-label-md text-on-surface-variant">Flavours (optional)</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {FLAVOURS.map((f) => (
            <Chip key={f} selected={flavours.has(f)} onSelectedChange={() => toggle(f)}>
              {f}
            </Chip>
          ))}
        </div>

        <p className="mt-md text-label-md text-on-surface-variant">How many scoops?</p>
        <div className="mt-2 flex items-center gap-md">
          <button
            type="button"
            className={stepBtn}
            aria-label="Decrease quantity"
            disabled={quantity <= 1}
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
          >
            −
          </button>
          <span className="min-w-8 text-center font-heading text-headline-md text-on-surface">
            {quantity}
          </span>
          <button
            type="button"
            className={stepBtn}
            aria-label="Increase quantity"
            disabled={quantity >= 20}
            onClick={() => setQuantity((q) => Math.min(20, q + 1))}
          >
            +
          </button>
        </div>

        {error && <p className="mt-md text-label-md text-error">{error}</p>}

        <div className="mt-lg flex gap-sm">
          <Button variant="ghost" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            fullWidth
            onClick={() => onSubmit({ quantity, flavours: [...flavours] })}
            disabled={submitting}
          >
            {submitting ? 'Placing…' : 'Place request'}
          </Button>
        </div>
      </div>
    </>
  );
}
