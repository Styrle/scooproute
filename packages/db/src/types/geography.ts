import { customType } from 'drizzle-orm/pg-core';

/** A WGS84 longitude/latitude pair. */
export interface LngLat {
  lng: number;
  lat: number;
}

/**
 * PostGIS `geography(Point, 4326)` column.
 *
 * - DDL: emits `geography(Point, 4326)` so migrations create the right column.
 * - Inserts: a `LngLat` is sent as EWKT, which PostGIS casts to geography. You
 *   can also insert via the `makePoint()` SQL helper in `geo.ts`.
 * - Reads: select through the `asGeoJSON()` helper so the value comes back as
 *   GeoJSON; selecting the raw column returns WKB hex, which this type does not
 *   decode.
 */
export const geographyPoint = customType<{ data: LngLat; driverData: string }>({
  dataType() {
    return 'geography(Point, 4326)';
  },
  toDriver({ lng, lat }: LngLat): string {
    return `SRID=4326;POINT(${lng} ${lat})`;
  },
  fromDriver(value: string): LngLat {
    if (typeof value === 'string' && value.startsWith('{')) {
      const geo = JSON.parse(value) as { coordinates: [number, number] };
      const [lng, lat] = geo.coordinates;
      return { lng, lat };
    }
    throw new Error(
      'geographyPoint: expected GeoJSON. Read geography columns via the asGeoJSON() helper.',
    );
  },
});
