'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Input, Button, Card } from '@scooproute/ui';

export interface MenuItemView {
  id: string;
  name: string;
  priceCents: number;
  inStock: boolean;
}

function penceToPounds(cents: number): string {
  return (cents / 100).toFixed(2);
}

function poundsToPence(value: string): number | null {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

export function MenuManager({ initialItems }: { initialItems: MenuItemView[] }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    const priceCents = poundsToPence(price);
    if (!name.trim()) return setError('Give the flavour a name.');
    if (priceCents == null) return setError('Enter a valid price.');

    setAdding(true);
    setError(null);
    try {
      const res = await fetch('/api/vendor/menu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), priceCents }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? `Failed (${res.status})`);
      }
      setName('');
      setPrice('');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the item.');
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="flex flex-col gap-md">
      <Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Input
              label="Flavour"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Strawberry Sundae"
            />
          </div>
          <div className="sm:w-32">
            <Input
              label="Price (£)"
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="3.50"
            />
          </div>
          <Button onClick={add} disabled={adding}>
            {adding ? 'Adding…' : 'Add'}
          </Button>
        </div>
        {error && <p className="mt-2 text-label-md text-error">{error}</p>}
      </Card>

      {initialItems.length === 0 ? (
        <p className="rounded-xl bg-surface-container-low px-4 py-6 text-center text-body-md text-on-surface-variant">
          No flavours yet. Add your first above.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {initialItems.map((item) => (
            <MenuRow key={item.id} item={item} />
          ))}
        </ul>
      )}
    </div>
  );
}

function MenuRow({ item }: { item: MenuItemView }) {
  const router = useRouter();
  const [name, setName] = useState(item.name);
  const [price, setPrice] = useState(penceToPounds(item.priceCents));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty = name !== item.name || price !== penceToPounds(item.priceCents);

  async function patch(changes: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/vendor/menu', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, ...changes }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? `Failed (${res.status})`);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    const priceCents = poundsToPence(price);
    if (!name.trim()) return setError('Name is required.');
    if (priceCents == null) return setError('Enter a valid price.');
    await patch({ name: name.trim(), priceCents });
  }

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/vendor/menu', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? `Failed (${res.status})`);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
      setBusy(false);
    }
  }

  return (
    <li className="rounded-xl bg-surface-container-low px-3 py-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[8rem] flex-1">
          <Input aria-label="Flavour name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="w-24">
          <Input
            aria-label="Price in pounds"
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </div>

        <button
          type="button"
          onClick={() => patch({ inStock: !item.inStock })}
          disabled={busy}
          role="switch"
          aria-checked={item.inStock}
          className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-label-md transition-colors disabled:opacity-50 ${
            item.inStock
              ? 'border-secondary/40 bg-secondary-container text-on-secondary-container'
              : 'border-outline-variant bg-surface-container-low text-on-surface-variant'
          }`}
        >
          <span className={`h-2.5 w-2.5 rounded-full ${item.inStock ? 'bg-secondary' : 'bg-outline'}`} />
          {item.inStock ? 'In stock' : 'Sold out'}
        </button>

        <Button size="sm" variant="ghost" onClick={save} disabled={busy || !dirty}>
          Save
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={remove}
          disabled={busy}
          className="text-error"
        >
          Delete
        </Button>
      </div>
      {error && <p className="mt-2 text-label-md text-error">{error}</p>}
    </li>
  );
}
