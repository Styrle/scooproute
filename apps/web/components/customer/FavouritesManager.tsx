'use client';

import { useState } from 'react';
import { Chip } from '@scooproute/ui';
import { FLAVOURS } from '@/lib/flavours';
import { EmptyState } from '@/components/EmptyState';

interface FavVendor {
  id: string;
  truckName: string;
  isOnline: boolean;
}

async function mutate(method: 'POST' | 'DELETE', kind: 'flavour' | 'vendor', value: string) {
  await fetch('/api/favourites', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind, value }),
  });
}

/**
 * t21 — manage favourites. Favourite flavours are toggled as chips (and
 * pre-select in the Request-a-Scoop sheet for quick re-request); favourite vans
 * are listed with their live online state and can be removed. Updates are
 * optimistic with a rollback if the request fails.
 */
export function FavouritesManager({
  initialFlavours,
  initialVendors,
}: {
  initialFlavours: string[];
  initialVendors: FavVendor[];
}) {
  const [flavours, setFlavours] = useState<Set<string>>(new Set(initialFlavours));
  const [vendors, setVendors] = useState<FavVendor[]>(initialVendors);

  async function toggleFlavour(f: string) {
    const has = flavours.has(f);
    setFlavours((prev) => {
      const next = new Set(prev);
      if (has) next.delete(f);
      else next.add(f);
      return next;
    });
    try {
      await mutate(has ? 'DELETE' : 'POST', 'flavour', f);
    } catch {
      // rollback
      setFlavours((prev) => {
        const next = new Set(prev);
        if (has) next.add(f);
        else next.delete(f);
        return next;
      });
    }
  }

  async function removeVendor(id: string) {
    const prev = vendors;
    setVendors((v) => v.filter((x) => x.id !== id));
    try {
      await mutate('DELETE', 'vendor', id);
    } catch {
      setVendors(prev);
    }
  }

  return (
    <div className="flex flex-col gap-lg">
      <section>
        <h2 className="font-heading text-headline-md text-on-surface">Favourite flavours</h2>
        <p className="mt-1 text-body-md text-on-surface-variant">
          These pre-select when you request a scoop.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {FLAVOURS.map((f) => (
            <Chip key={f} selected={flavours.has(f)} onSelectedChange={() => void toggleFlavour(f)}>
              {f}
            </Chip>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-heading text-headline-md text-on-surface">Favourite vans</h2>
        {vendors.length === 0 ? (
          <div className="mt-3">
            <EmptyState
              emoji="🚐"
              title="No saved vans yet"
              description="Tap a van on the map and hit Save to keep it here."
            />
          </div>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {vendors.map((v) => (
              <li
                key={v.id}
                className="flex items-center gap-3 rounded-2xl bg-surface-container-lowest px-3 py-3"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-secondary-container font-heading text-label-md text-on-secondary-container">
                  {v.truckName.slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-heading text-body-md font-semibold text-on-surface">
                    {v.truckName}
                  </p>
                  <p className="flex items-center gap-1.5 text-label-sm text-on-surface-variant">
                    <span
                      className={`h-2 w-2 rounded-full ${v.isOnline ? 'bg-secondary' : 'bg-outline'}`}
                    />
                    {v.isOnline ? 'Online now' : 'Offline'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void removeVendor(v.id)}
                  className="shrink-0 rounded-full px-3 py-1.5 text-label-md text-primary hover:bg-primary/10"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
