import { sql } from 'drizzle-orm';
import { db } from '../client';
import type { LngLat } from '../types/geography';

/**
 * Live demand aggregation (t18 / reused by the vendor "Zones by volume", t26).
 *
 * Reads *live* `scoop_requests` and snaps each pin to a fixed degree grid
 * (`ST_SnapToGrid`), grouping pins that fall in the same cell into one zone.
 * The marker sits on the true centroid of the cell's members
 * (`ST_Centroid(ST_Collect(...))`), not the grid corner, so it tracks the
 * cluster as pins come and go.
 *
 * This deliberately does NOT touch the `demand_zones` table — that's the
 * materialised snapshot the Phase 3 aggregation job (t37) writes for trends and
 * ranking. t18 computes zones on demand so it needs no new migration and stays
 * out of the worker's lane.
 *
 * The degree cell is an approximation (a longitude degree shrinks with
 * latitude), which is fine for an MVP "N people want ice cream here" badge; t37
 * can do the projected/metric version when it lands.
 */
export interface DemandCluster {
  /** Stable id derived from the snapped grid cell (survives pin churn). */
  id: string;
  /** Centroid of the cell's pins. */
  center: LngLat;
  /** Number of live requests in the cell. */
  count: number;
  /** Summed requested quantity (feeds the vendor revenue estimate, t29). */
  quantity: number;
}

export interface DemandClusterOptions {
  /** Grid cell size in degrees (~0.002 ≈ 130–220 m depending on latitude). */
  cellDegrees?: number;
  /** Minimum pins for a cell to count as a high-demand zone. */
  minCount?: number;
  /** Optional bbox filter as [west, south, east, north] in WGS84. */
  bbox?: [number, number, number, number];
  /** Hard cap on returned zones. */
  limit?: number;
}

const DEFAULT_CELL_DEGREES = 0.002;
const DEFAULT_MIN_COUNT = 2;
const DEFAULT_LIMIT = 200;

interface ClusterRow {
  cell_x: number;
  cell_y: number;
  center: string;
  count: number;
  quantity: number;
}

export async function getDemandClusters(
  opts: DemandClusterOptions = {},
): Promise<DemandCluster[]> {
  const cell = opts.cellDegrees ?? DEFAULT_CELL_DEGREES;
  const min = opts.minCount ?? DEFAULT_MIN_COUNT;
  const limit = opts.limit ?? DEFAULT_LIMIT;

  const bboxFilter = opts.bbox
    ? sql` AND location::geometry && ST_MakeEnvelope(${opts.bbox[0]}, ${opts.bbox[1]}, ${opts.bbox[2]}, ${opts.bbox[3]}, 4326)`
    : sql``;

  const result = await db.execute(sql`
    SELECT
      ST_X(ST_SnapToGrid(location::geometry, ${cell})) AS cell_x,
      ST_Y(ST_SnapToGrid(location::geometry, ${cell})) AS cell_y,
      ST_AsGeoJSON(ST_Centroid(ST_Collect(location::geometry))) AS center,
      COUNT(*)::int AS count,
      COALESCE(SUM(quantity), 0)::int AS quantity
    FROM scoop_requests
    WHERE status = 'requested'
      AND (expires_at IS NULL OR expires_at > now())${bboxFilter}
    GROUP BY cell_x, cell_y
    HAVING COUNT(*) >= ${min}
    ORDER BY count DESC
    LIMIT ${limit}
  `);

  // postgres-js returns an array-like RowList; normalise to a typed array.
  const rows = Array.from(result as unknown as Iterable<ClusterRow>);

  return rows.map((r) => {
    const geo = JSON.parse(r.center) as { coordinates: [number, number] };
    return {
      id: `${r.cell_x.toFixed(5)}:${r.cell_y.toFixed(5)}`,
      center: { lng: geo.coordinates[0], lat: geo.coordinates[1] },
      count: r.count,
      quantity: r.quantity,
    };
  });
}

/**
 * Headline counts for the vendor dashboard's "Top Demand" tiles (t25).
 * Computed live from `scoop_requests`; structured so a Phase 3 realtime feed
 * can push the same shape without changing the UI. `activeRoutes` counts
 * vendors currently committed to a zone (`status='matched'`), so it stays 0
 * until accept-route (t30) lands.
 */
export interface DemandSummary {
  liveRequests: number;
  scoopsRequested: number;
  activeZones: number;
  activeRoutes: number;
}

interface SummaryRow {
  live_requests: number;
  scoops_requested: number;
  active_routes: number;
}

export async function getDemandSummary(
  opts: { cellDegrees?: number } = {},
): Promise<DemandSummary> {
  const totalsRes = await db.execute(sql`
    SELECT
      COUNT(*) FILTER (
        WHERE status = 'requested' AND (expires_at IS NULL OR expires_at > now())
      )::int AS live_requests,
      COALESCE(SUM(quantity) FILTER (
        WHERE status = 'requested' AND (expires_at IS NULL OR expires_at > now())
      ), 0)::int AS scoops_requested,
      COUNT(DISTINCT matched_vendor_id) FILTER (WHERE status = 'matched')::int AS active_routes
    FROM scoop_requests
  `);
  const totals = Array.from(totalsRes as unknown as Iterable<SummaryRow>)[0];

  // Reuse the same snap-to-grid clustering (t18) so "active zones" matches what
  // the map and the ranked list show. minCount 1 = any cell with demand.
  const clusters = await getDemandClusters({
    minCount: 1,
    cellDegrees: opts.cellDegrees,
    limit: 1000,
  });

  return {
    liveRequests: totals?.live_requests ?? 0,
    scoopsRequested: totals?.scoops_requested ?? 0,
    activeZones: clusters.length,
    activeRoutes: totals?.active_routes ?? 0,
  };
}

/**
 * Detail for a single demand zone (t28): the live request queue, waiting
 * totals, and an hourly demand trend. The clicked centroid is re-snapped to the
 * same grid (t18) to recover its cell, then members are matched by equal
 * snapped cell. Trend is derived live from `created_at` (bucketed in UTC to stay
 * timezone-safe); the materialised snapshots from t37 will replace this with
 * longer history later.
 */
export interface ZoneRequest {
  id: string;
  quantity: number;
  flavorNote: string | null;
  createdAt: string;
  ageMinutes: number;
}

export interface DemandTrendPoint {
  /** UTC hour-start, ISO. */
  bucket: string;
  count: number;
}

export interface ZoneDetail {
  center: LngLat;
  waitingCount: number;
  scoopsWaiting: number;
  /** Requests in this cell already matched to the asking vendor (t30). */
  reservedCount: number;
  reservedScoops: number;
  requests: ZoneRequest[];
  trend: DemandTrendPoint[];
}

interface QueueRow {
  id: string;
  quantity: number;
  flavor_note: string | null;
  created_at: string | Date;
  loc: string;
}

interface TrendRow {
  created_at: string | Date;
}

export async function getZoneDetail(
  point: LngLat,
  opts: { cellDegrees?: number; trendHours?: number; vendorId?: string } = {},
): Promise<ZoneDetail> {
  const cell = opts.cellDegrees ?? DEFAULT_CELL_DEGREES;
  const hours = opts.trendHours ?? 6;

  const cellMatch = sql`ST_SnapToGrid(location::geometry, ${cell}) = ST_SnapToGrid(ST_SetSRID(ST_MakePoint(${point.lng}, ${point.lat}), 4326)::geometry, ${cell})`;

  const queueRes = await db.execute(sql`
    SELECT id, quantity, flavor_note, created_at,
           ST_AsGeoJSON(location::geometry) AS loc
    FROM scoop_requests
    WHERE status = 'requested'
      AND (expires_at IS NULL OR expires_at > now())
      AND ${cellMatch}
    ORDER BY created_at ASC
  `);
  const queueRows = Array.from(queueRes as unknown as Iterable<QueueRow>);

  const trendRes = await db.execute(sql`
    SELECT created_at
    FROM scoop_requests
    WHERE created_at > now() - make_interval(hours => ${hours})
      AND ${cellMatch}
  `);
  const trendRows = Array.from(trendRes as unknown as Iterable<TrendRow>);

  const now = Date.now();
  const requests: ZoneRequest[] = queueRows.map((r) => {
    const created = new Date(r.created_at as string);
    return {
      id: r.id,
      quantity: r.quantity,
      flavorNote: r.flavor_note,
      createdAt: created.toISOString(),
      ageMinutes: Math.max(0, Math.round((now - created.getTime()) / 60000)),
    };
  });

  // Centroid of live members; fall back to the clicked point if the zone emptied.
  let center: LngLat = { lng: point.lng, lat: point.lat };
  if (queueRows.length > 0) {
    let sx = 0;
    let sy = 0;
    for (const r of queueRows) {
      const g = JSON.parse(r.loc) as { coordinates: [number, number] };
      sx += g.coordinates[0];
      sy += g.coordinates[1];
    }
    center = { lng: sx / queueRows.length, lat: sy / queueRows.length };
  }

  // Bucket created_at into continuous UTC hours so the chart has no gaps.
  const counts = new Map<number, number>();
  for (const t of trendRows) {
    const d = new Date(t.created_at as string);
    const hourMs = Math.floor(d.getTime() / 3_600_000) * 3_600_000;
    counts.set(hourMs, (counts.get(hourMs) ?? 0) + 1);
  }
  const curHourMs = Math.floor(now / 3_600_000) * 3_600_000;
  const trend: DemandTrendPoint[] = [];
  for (let i = hours - 1; i >= 0; i--) {
    const ms = curHourMs - i * 3_600_000;
    trend.push({ bucket: new Date(ms).toISOString(), count: counts.get(ms) ?? 0 });
  }

  // What this vendor has already reserved in the cell (t30), if a vendor asked.
  let reservedCount = 0;
  let reservedScoops = 0;
  if (opts.vendorId) {
    const resRes = await db.execute(sql`
      SELECT
        COUNT(*)::int AS reserved_count,
        COALESCE(SUM(quantity), 0)::int AS reserved_scoops
      FROM scoop_requests
      WHERE status = 'matched'
        AND matched_vendor_id = ${opts.vendorId}
        AND ${cellMatch}
    `);
    const row = Array.from(
      resRes as unknown as Iterable<{ reserved_count: number; reserved_scoops: number }>,
    )[0];
    reservedCount = row?.reserved_count ?? 0;
    reservedScoops = row?.reserved_scoops ?? 0;
  }

  return {
    center,
    waitingCount: requests.length,
    scoopsWaiting: requests.reduce((s, r) => s + r.quantity, 0),
    reservedCount,
    reservedScoops,
    requests,
    trend,
  };
}

/**
 * t30 — accept a zone. Reserves every *open* request in the clicked cell to the
 * vendor by flipping it to `status='matched'` with their profile id. Already-
 * matched or expired requests are untouched, so re-accepting is a safe no-op and
 * two vendors can't double-book the same pin. Returns how many were reserved.
 */
export async function acceptZoneForVendor(params: {
  vendorId: string;
  point: LngLat;
  cellDegrees?: number;
}): Promise<{ reserved: number; customerIds: string[] }> {
  const cell = params.cellDegrees ?? DEFAULT_CELL_DEGREES;
  const res = await db.execute(sql`
    UPDATE scoop_requests
    SET status = 'matched', matched_vendor_id = ${params.vendorId}
    WHERE status = 'requested'
      AND (expires_at IS NULL OR expires_at > now())
      AND ST_SnapToGrid(location::geometry, ${cell}) = ST_SnapToGrid(ST_SetSRID(ST_MakePoint(${params.point.lng}, ${params.point.lat}), 4326)::geometry, ${cell})
    RETURNING id, customer_id
  `);
  const rows = Array.from(res as unknown as Iterable<{ id: string; customer_id: string }>);
  const customerIds = Array.from(new Set(rows.map((r) => r.customer_id)));
  return { reserved: rows.length, customerIds };
}

/**
 * t40 — mark a stop complete. Flips every request this vendor reserved in the
 * clicked cell from `matched` to `fulfilled`, so the stop leaves their active
 * queue and the demand counts settle. Returns how many were served and the
 * distinct customers, so the caller can tell them the van arrived.
 */
export async function completeZoneForVendor(params: {
  vendorId: string;
  point: LngLat;
  cellDegrees?: number;
}): Promise<{ completed: number; customerIds: string[]; requestIds: string[] }> {
  const cell = params.cellDegrees ?? DEFAULT_CELL_DEGREES;
  const res = await db.execute(sql`
    UPDATE scoop_requests
    SET status = 'fulfilled'
    WHERE status = 'matched'
      AND matched_vendor_id = ${params.vendorId}
      AND ST_SnapToGrid(location::geometry, ${cell}) = ST_SnapToGrid(ST_SetSRID(ST_MakePoint(${params.point.lng}, ${params.point.lat}), 4326)::geometry, ${cell})
    RETURNING id, customer_id
  `);
  const rows = Array.from(res as unknown as Iterable<{ id: string; customer_id: string }>);
  const customerIds = Array.from(new Set(rows.map((r) => r.customer_id)));
  const requestIds = rows.map((r) => r.id);
  return { completed: rows.length, customerIds, requestIds };
}

/**
 * Average in-stock menu price (minor units) for a vendor — the basis for the
 * per-zone revenue estimate (t29). Returns null when the vendor has no priced
 * in-stock items yet.
 */
export async function getVendorAveragePriceCents(vendorId: string): Promise<number | null> {
  const res = await db.execute(sql`
    SELECT AVG(price_cents)::float AS avg
    FROM menu_items
    WHERE vendor_id = ${vendorId} AND in_stock = true
  `);
  const row = Array.from(res as unknown as Iterable<{ avg: number | null }>)[0];
  return row?.avg != null ? Math.round(row.avg) : null;
}
