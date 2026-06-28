'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import Map, {
  AttributionControl,
  NavigationControl,
  GeolocateControl,
  type MapRef,
} from 'react-map-gl/maplibre';
import type { ReactNode, Ref } from 'react';
import { DEFAULT_CENTER, DEFAULT_ZOOM, getMapStyle, type LngLat } from './providers';

export interface ScoopMapProps {
  initialCenter?: LngLat;
  initialZoom?: number;
  /** Forwarded to the underlying map for imperative camera control (flyTo, etc.). */
  mapRef?: Ref<MapRef>;
  /** Built-in MapLibre geolocate control. Off when the app supplies its own (t13). */
  showGeolocate?: boolean;
  showNavigation?: boolean;
  /** Fires after the camera settles. Read bounds via `mapRef` to scope queries (t18). */
  onMoveEnd?: () => void;
  /** Markers / overlays rendered as children (cone markers, t14). */
  children?: ReactNode;
}

/**
 * Provider-agnostic map surface. Components elsewhere import this (and the
 * marker/Popup helpers re-exported from this package), never react-map-gl or
 * maplibre-gl directly, so the renderer stays swappable.
 */
export function ScoopMap({
  initialCenter = DEFAULT_CENTER,
  initialZoom = DEFAULT_ZOOM,
  mapRef,
  showGeolocate = false,
  showNavigation = true,
  onMoveEnd,
  children,
}: ScoopMapProps) {
  return (
    <Map
      ref={mapRef}
      initialViewState={{
        longitude: initialCenter.lng,
        latitude: initialCenter.lat,
        zoom: initialZoom,
      }}
      mapStyle={getMapStyle()}
      style={{ width: '100%', height: '100%' }}
      attributionControl={false}
      onMoveEnd={onMoveEnd ? () => onMoveEnd() : undefined}
      reuseMaps
    >
      <AttributionControl compact position="bottom-left" />
      {showNavigation && <NavigationControl position="top-right" showCompass={false} />}
      {showGeolocate && <GeolocateControl position="top-right" trackUserLocation />}
      {children}
    </Map>
  );
}
