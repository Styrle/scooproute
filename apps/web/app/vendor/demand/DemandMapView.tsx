'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ScoopMap,
  DemandZoneMarker,
  Source,
  Layer,
  type LngLat,
  type MapRef,
  type LayerProps,
} from '@scooproute/maps';

interface DemandZone {
  id: string;
  center: LngLat;
  count: number;
}

type ZoneFeature = GeoJSON.Feature<GeoJSON.Point, { count: number }>;

// MapLibre heatmap, coloured along the Sundae Modernism ramp (mint → strawberry).
const heatmapLayer: LayerProps = {
  id: 'demand-heat',
  type: 'heatmap',
  paint: {
    'heatmap-weight': ['interpolate', ['linear'], ['get', 'count'], 0, 0, 1, 0.4, 10, 1],
    'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 10, 1, 16, 3],
    'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 10, 18, 16, 46],
    'heatmap-opacity': 0.75,
    'heatmap-color': [
      'interpolate',
      ['linear'],
      ['heatmap-density'],
      0, 'rgba(255,248,245,0)',
      0.2, '#a1f2d9',
      0.45, '#ffd9df',
      0.65, '#ff85a1',
      0.85, '#a03b56',
      1, '#771b38',
    ],
  },
};

export default function DemandMapView() {
  const router = useRouter();
  const mapRef = useRef<MapRef>(null);
  const [zones, setZones] = useState<DemandZone[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadZones = useCallback(async () => {
    const params = new URLSearchParams({ min: '1' });
    const bounds = mapRef.current?.getBounds();
    if (bounds) {
      params.set(
        'bbox',
        [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()].join(','),
      );
    }
    try {
      const res = await fetch(`/api/demand-zones?${params.toString()}`);
      if (!res.ok) return;
      const data = (await res.json()) as { zones?: DemandZone[] };
      setZones(data.zones ?? []);
    } catch {
      /* keep last good set */
    }
  }, []);

  const handleMoveEnd = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void loadZones(), 400);
  }, [loadZones]);

  useEffect(() => {
    void loadZones();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [loadZones]);

  const featureCollection: GeoJSON.FeatureCollection<GeoJSON.Point, { count: number }> = {
    type: 'FeatureCollection',
    features: zones.map<ZoneFeature>((z) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [z.center.lng, z.center.lat] },
      properties: { count: z.count },
    })),
  };

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div className="absolute inset-0">
        <ScoopMap mapRef={mapRef} onMoveEnd={handleMoveEnd}>
          <Source id="demand" type="geojson" data={featureCollection}>
            <Layer {...heatmapLayer} />
          </Source>

          {/* Exact counts on top of the intensity wash; tap to open zone detail (t28). */}
          {zones.map((zone) => (
            <DemandZoneMarker
              key={zone.id}
              position={zone.center}
              count={zone.count}
              onClick={() =>
                router.push(`/vendor/demand/zone?lng=${zone.center.lng}&lat=${zone.center.lat}`)
              }
            />
          ))}
        </ScoopMap>
      </div>

      {/* Legend */}
      <div className="pointer-events-none absolute bottom-4 right-4 rounded-xl bg-surface/95 px-3 py-2 text-label-sm text-on-surface-variant shadow-ambient backdrop-blur">
        <p className="mb-1 font-heading text-on-surface">Demand</p>
        <div className="flex items-center gap-2">
          <span className="h-2 w-16 rounded-full bg-gradient-to-r from-secondary-container via-primary-container to-primary" />
          <span>low → high</span>
        </div>
      </div>

      {zones.length === 0 && (
        <div className="pointer-events-none absolute inset-x-0 top-4 mx-auto w-fit rounded-full bg-surface/95 px-4 py-2 text-label-md text-on-surface-variant shadow-ambient backdrop-blur">
          No live demand in view yet
        </div>
      )}
    </div>
  );
}
