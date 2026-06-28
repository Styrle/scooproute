import { sql, type SQL, type AnyColumn } from 'drizzle-orm';
import type { LngLat } from './types/geography';

type GeoExpr = AnyColumn | SQL;

/** A geography point literal for inserts/comparisons: `ST_SetSRID(ST_MakePoint(lng,lat),4326)`. */
export function makePoint({ lng, lat }: LngLat): SQL {
  return sql`ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography`;
}

/** Read a geography column as a GeoJSON string (parse with JSON.parse on the result). */
export function asGeoJSON(column: GeoExpr): SQL<string> {
  return sql<string>`ST_AsGeoJSON(${column})`;
}

/** True when `column` is within `meters` of `point`. Index-friendly (uses ST_DWithin). */
export function withinMeters(column: GeoExpr, point: LngLat, meters: number): SQL<boolean> {
  return sql<boolean>`ST_DWithin(${column}, ${makePoint(point)}, ${meters})`;
}

/** Great-circle distance in metres between `column` and `point`. */
export function distanceMeters(column: GeoExpr, point: LngLat): SQL<number> {
  return sql<number>`ST_Distance(${column}, ${makePoint(point)})`;
}
