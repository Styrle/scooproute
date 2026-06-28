'use client';

import { Marker } from 'react-map-gl/maplibre';
import type { LngLat } from '../providers';

/** Pulsing "you are here" dot in the Mint brand colour. */
export function UserLocationMarker({ position }: { position: LngLat }) {
  return (
    <Marker longitude={position.lng} latitude={position.lat} anchor="center">
      <span className="relative flex h-4 w-4" aria-label="Your location">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-secondary/60" />
        <span className="relative inline-flex h-4 w-4 rounded-full border-2 border-white bg-secondary" />
      </span>
    </Marker>
  );
}
