'use client';

import { Marker } from 'react-map-gl/maplibre';
import type { LngLat } from '../providers';

export interface DemandZoneMarkerProps {
  position: LngLat;
  /** Number of live requests aggregated into this zone. */
  count: number;
  onClick?: () => void;
}

/**
 * A "N people want ice cream here" demand badge (t18). Sits beneath van and
 * user markers as ambient social proof; the diameter grows gently with the
 * count so busier streets read as hotter without dominating the map.
 */
export function DemandZoneMarker({ position, count, onClick }: DemandZoneMarkerProps) {
  // 40px floor, ~+8px per doubling, capped so a runaway cell can't fill the map.
  const size = Math.round(Math.min(72, 40 + Math.log2(count + 1) * 8));

  return (
    <Marker longitude={position.lng} latitude={position.lat} anchor="center">
      <button
        type="button"
        aria-label={`${count} ${count === 1 ? 'person wants' : 'people want'} ice cream here`}
        onClick={(e) => {
          e.stopPropagation();
          onClick?.();
        }}
        className="grid place-items-center rounded-full bg-primary/90 font-heading font-bold text-on-primary shadow-ambient-lg ring-4 ring-primary-container/50 transition-transform duration-150 hover:scale-105"
        style={{ width: size, height: size, fontSize: Math.max(13, size * 0.34) }}
      >
        {count}
      </button>
    </Marker>
  );
}
