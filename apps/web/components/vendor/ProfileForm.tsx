'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Input, Button } from '@scooproute/ui';

export interface ProfileFormProps {
  initial: {
    truckName: string;
    businessId: string;
    photoUrl: string;
    contactPhone: string;
  };
}

export function ProfileForm({ initial }: ProfileFormProps) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    setSaved(false);
  }

  async function save() {
    setPending(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch('/api/vendor/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          truckName: form.truckName,
          businessId: form.businessId,
          photoUrl: form.photoUrl,
          contactPhone: form.contactPhone,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? `Failed (${res.status})`);
      }
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your profile.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-md">
      {form.photoUrl?.trim() && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={form.photoUrl}
          alt="Truck"
          className="h-40 w-full rounded-xl object-cover"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
      )}

      <Input
        label="Truck name"
        value={form.truckName}
        onChange={(e) => set('truckName', e.target.value)}
        placeholder="The Whippy Wagon"
      />
      <Input
        label="Business ID"
        value={form.businessId}
        onChange={(e) => set('businessId', e.target.value)}
        placeholder="Company or licence number"
        hint="Shown to no one for now; used later for verification."
      />
      <Input
        label="Photo URL"
        value={form.photoUrl}
        onChange={(e) => set('photoUrl', e.target.value)}
        placeholder="https://…"
        hint="Paste an image link. Direct uploads come with object storage later."
      />
      <Input
        label="Contact phone"
        type="tel"
        value={form.contactPhone}
        onChange={(e) => set('contactPhone', e.target.value)}
        placeholder="07…"
      />

      {error && <p className="text-label-md text-error">{error}</p>}
      {saved && <p className="text-label-md text-secondary">Saved.</p>}

      <div>
        <Button onClick={save} disabled={pending}>
          {pending ? 'Saving…' : 'Save profile'}
        </Button>
      </div>
    </div>
  );
}
