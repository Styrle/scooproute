'use client';

import { useState } from 'react';
import { Button, Card, CardTitle, CardDescription, Input, Chip, MeltingScoopBar } from '@scooproute/ui';

const FLAVOURS = ['Strawberry', 'Mint choc', 'Vanilla', 'Pistachio', 'Cherry'];

export default function StyleguidePage() {
  const [selected, setSelected] = useState<Set<string>>(new Set(['Mint choc']));
  const [progress, setProgress] = useState(45);

  const toggle = (f: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(f) ? next.delete(f) : next.add(f);
      return next;
    });

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-lg px-margin-mobile py-lg md:px-margin-desktop">
      <header>
        <p className="text-label-md uppercase tracking-wide text-primary">Sundae Modernism</p>
        <h1 className="mt-1 font-heading text-headline-lg text-on-background">UI kit</h1>
        <p className="mt-1 text-body-md text-on-surface-variant">
          The shared components (t04), themed from the design tokens (t03).
        </p>
      </header>

      <section className="flex flex-col gap-sm">
        <h2 className="font-heading text-headline-md">Buttons</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button>Request a Scoop</Button>
          <Button variant="secondary">Go online</Button>
          <Button variant="outline">Favourites</Button>
          <Button variant="ghost">Skip</Button>
          <Button disabled>Disabled</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
        </div>
      </section>

      <section className="flex flex-col gap-sm">
        <h2 className="font-heading text-headline-md">Cards</h2>
        <div className="grid gap-md md:grid-cols-3">
          <Card accent="strawberry">
            <CardTitle>High priority</CardTitle>
            <CardDescription>Strawberry accent strip.</CardDescription>
          </Card>
          <Card accent="mint">
            <CardTitle>Route stop</CardTitle>
            <CardDescription>Mint accent strip.</CardDescription>
          </Card>
          <Card accent="cherry">
            <CardTitle>Completed</CardTitle>
            <CardDescription>Cherry on top.</CardDescription>
          </Card>
        </div>
      </section>

      <section className="flex flex-col gap-sm">
        <h2 className="font-heading text-headline-md">Inputs</h2>
        <Input label="Where's the scoop?" placeholder="Search an address…" hint="Mint focus ring." />
        <Input label="Truck name" defaultValue="" error="This field is required." />
      </section>

      <section className="flex flex-col gap-sm">
        <h2 className="font-heading text-headline-md">Chips</h2>
        <div className="flex flex-wrap gap-2">
          {FLAVOURS.map((f) => (
            <Chip key={f} selected={selected.has(f)} onSelectedChange={() => toggle(f)}>
              {f}
            </Chip>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-sm">
        <h2 className="font-heading text-headline-md">Melting Scoop bar</h2>
        <Card>
          <MeltingScoopBar value={progress} label="Route progress" />
          <div className="mt-md flex gap-3">
            <Button size="sm" variant="outline" onClick={() => setProgress((p) => Math.max(0, p - 10))}>
              −10%
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setProgress((p) => Math.min(100, p + 10))}>
              +10%
            </Button>
          </div>
        </Card>
      </section>
    </main>
  );
}
