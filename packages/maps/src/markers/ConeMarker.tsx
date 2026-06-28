'use client';

import { Marker } from 'react-map-gl/maplibre';
import type { LngLat } from '../providers';

export interface ConeMarkerProps {
  position: LngLat;
  label?: string;
  selected?: boolean;
  onClick?: () => void;
}

/** Custom ice cream cone marker for a van (DESIGN.md custom map markers). */
export function ConeMarker({ position, label, selected = false, onClick }: ConeMarkerProps) {
  return (
    <Marker longitude={position.lng} latitude={position.lat} anchor="bottom">
      <button
        type="button"
        aria-label={label ? `Ice cream van: ${label}` : 'Ice cream van'}
        onClick={(e) => {
          // Marker DOM sits above the canvas, so this won't trigger a map click.
          e.stopPropagation();
          onClick?.();
        }}
        className={`block origin-bottom drop-shadow transition-transform duration-150 ${
          selected ? 'scale-125' : 'hover:scale-110'
        }`}
      >
        <svg width="34" height="44" viewBox="0 0 34 44" fill="none" xmlns="http://www.w3.org/2000/svg">
          {/* scoop */}
          <circle cx="17" cy="13" r="11" fill="#a03b56" stroke="#fff8f5" strokeWidth="2.5" />
          <circle cx="13" cy="10" r="2.4" fill="#ffb1c0" />
          {/* cone */}
          <path
            d="M7.5 22 L17 43 L26.5 22 Z"
            fill="#cfa06a"
            stroke="#fff8f5"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </Marker>
  );
}
