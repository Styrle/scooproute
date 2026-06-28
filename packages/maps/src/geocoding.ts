import type { LngLat } from './providers';

export interface GeocodeResult {
  name: string;
  center: LngLat;
}

interface MapTilerFeature {
  place_name?: string;
  text?: string;
  center: [number, number];
}
interface MapTilerResponse {
  features?: MapTilerFeature[];
}
interface NominatimItem {
  display_name: string;
  lon: string;
  lat: string;
}

/**
 * Forward geocoding for the "Where's the scoop?" search (t15). Uses MapTiler's
 * geocoder when a key is present; otherwise falls back to OpenStreetMap's
 * Nominatim for local dev (light use only — not for production traffic).
 * Provider details stay in this package so the search UI never knows the source.
 */
export async function geocode(
  query: string,
  opts?: { signal?: AbortSignal },
): Promise<GeocodeResult[]> {
  const q = query.trim();
  if (!q) return [];

  const key = process.env.NEXT_PUBLIC_MAPTILER_KEY;
  if (key) {
    const url = `https://api.maptiler.com/geocoding/${encodeURIComponent(q)}.json?key=${key}&limit=5`;
    const res = await fetch(url, { signal: opts?.signal });
    if (!res.ok) return [];
    const data = (await res.json()) as MapTilerResponse;
    return (data.features ?? []).map((f) => ({
      name: f.place_name ?? f.text ?? 'Unknown place',
      center: { lng: f.center[0], lat: f.center[1] },
    }));
  }

  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { signal: opts?.signal, headers: { Accept: 'application/json' } });
  if (!res.ok) return [];
  const data = (await res.json()) as NominatimItem[];
  return data.map((d) => ({
    name: d.display_name,
    center: { lng: Number(d.lon), lat: Number(d.lat) },
  }));
}
