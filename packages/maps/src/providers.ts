/**
 * Map provider boundary. All tile/style concerns live here so swapping the
 * provider (MapTiler → Protomaps/Mapbox/Google) is a change to this file only.
 */
export interface LngLat {
  lng: number;
  lat: number;
}

/** Manchester city centre — matches the dev seed. */
export const DEFAULT_CENTER: LngLat = { lng: -2.2426, lat: 53.4808 };
export const DEFAULT_ZOOM = 13;

/**
 * Returns the MapLibre style. Uses MapTiler's free tier when a key is present,
 * otherwise falls back to MapLibre's keyless demo style so the map still renders
 * during local development. Both are swappable without touching map components.
 */
export function getMapStyle(): string {
  const key = process.env.NEXT_PUBLIC_MAPTILER_KEY;
  if (key) {
    return `https://api.maptiler.com/maps/streets-v2/style.json?key=${key}`;
  }
  return 'https://demotiles.maplibre.org/style.json';
}

export function hasTileProvider(): boolean {
  return !!process.env.NEXT_PUBLIC_MAPTILER_KEY;
}
