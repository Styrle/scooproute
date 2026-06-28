import type { ReactNode } from 'react';
import { Card } from '@scooproute/ui';

export interface StatTileProps {
  label: string;
  value: ReactNode;
  hint?: string;
  accent?: 'strawberry' | 'mint' | 'none';
}

/** A single headline metric on the vendor dashboard (t25). */
export function StatTile({ label, value, hint, accent = 'none' }: StatTileProps) {
  return (
    <Card accent={accent}>
      <p className="text-label-md text-on-surface-variant">{label}</p>
      <p className="mt-1 font-heading text-headline-lg text-on-surface">{value}</p>
      {hint && <p className="mt-1 text-label-md text-on-surface-variant">{hint}</p>}
    </Card>
  );
}
