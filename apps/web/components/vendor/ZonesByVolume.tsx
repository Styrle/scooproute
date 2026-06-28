import Link from 'next/link';
import { Card, CardTitle, CardDescription } from '@scooproute/ui';
import type { DemandCluster } from '@scooproute/db';

export interface ZonesByVolumeProps {
  zones: DemandCluster[];
}

/** Format a centroid as a compact, human-ish location hint. */
function coordLabel({ lng, lat }: { lng: number; lat: number }): string {
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

/**
 * t26 — ranked list of demand zones by request count. Reuses the same
 * snap-to-grid clusters as the customer map (t18). Zones are named by rank for
 * now; reverse-geocoding to street names is a later polish (lands naturally
 * with the zone detail screen, t28). The "accept route" action arrives in t30.
 */
export function ZonesByVolume({ zones }: ZonesByVolumeProps) {
  const top = zones[0]?.count ?? 0;

  return (
    <Card accent="strawberry">
      <CardTitle>Zones by volume</CardTitle>
      <CardDescription className="mb-md">
        Streets ranked by live request count (t26).
      </CardDescription>

      {zones.length === 0 ? (
        <p className="rounded-xl bg-surface-container-low px-4 py-6 text-center text-body-md text-on-surface-variant">
          No live demand yet. Zones appear here as customers drop request pins.
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {zones.map((zone, i) => {
            const pct = top > 0 ? Math.round((zone.count / top) * 100) : 0;
            return (
              <li key={zone.id}>
                <Link
                  href={`/vendor/demand/zone?lng=${zone.center.lng}&lat=${zone.center.lat}`}
                  className="flex items-center gap-3 rounded-xl bg-surface-container-low px-3 py-2.5 transition-colors hover:bg-surface-container"
                >
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary/10 font-heading text-label-md font-bold text-primary">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body-md text-on-surface">Zone {i + 1}</p>
                    <p className="truncate text-label-sm text-on-surface-variant">
                      {coordLabel(zone.center)}
                    </p>
                    <div
                      className="mt-1.5 h-1.5 rounded-full bg-primary/70"
                      style={{ width: `${Math.max(pct, 6)}%` }}
                      aria-hidden
                    />
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-heading text-headline-md text-on-surface">{zone.count}</p>
                    <p className="text-label-sm text-on-surface-variant">
                      {zone.quantity} {zone.quantity === 1 ? 'scoop' : 'scoops'}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
