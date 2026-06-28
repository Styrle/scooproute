import { sql, type SQL } from 'drizzle-orm';
import { db } from '../client';
import type { LngLat } from '../types/geography';
import type { DemandTrendPoint } from './demand';

/**
 * t37 — demand aggregation job.
 *
 * Runs the *same* snap-to-grid clustering the app computes live (t18), but on a
 * schedule, and materialises the result into `demand_zones`: one row per zone,
 * all sharing this pass's `computed_at`. Successive passes accumulate, so:
 *   - the newest `computed_at` is the current ranking, and
 *   - rows sharing a `cell_key` across passes are a zone's trend over time.
 *
 * Kept deliberately consistent with `getDemandClusters` so the materialised
 * ranking matches what the live map/list show; the win here is durable history
 * (the t28 trend chart) and a single periodic feed the dashboard can subscribe
 * to, rather than every client re-clustering on its own.
 */

const DEFAULT_CELL_DEGREES = 0.002;
/** Snapshot every cell with demand; consumers filter by request_count for "high". */
const DEFAULT_MIN_COUNT = 1;
/** Drop snapshots older than this so the table stays bounded. */
const DEFAULT_RETENTION_HOURS = 24;

/**
 * Stable id for a snapped grid cell. Built in SQL (not JS) so the value written
 * by the worker and the value a reader derives from a clicked point are bit-for-
 * bit identical — floating-point snapping is left entirely to PostGIS.
 */
function cellKeyExpr(snap: SQL): SQL<string> {
  return sql<string>`to_char(ST_X(${snap}), 'FM999990.000000') || ':' || to_char(ST_Y(${snap}), 'FM999990.000000')`;
}

export interface AggregationOptions {
  /** Grid cell size in degrees (must match the live clustering to stay aligned). */
  cellDegrees?: number;
  /** Minimum pins for a cell to be snapshotted. */
  minCount?: number;
  /** Snapshots older than this many hours are pruned after the pass. */
  retentionHours?: number;
}

export interface AggregatedZone {
  cellKey: string;
  requestCount: number;
  scoopsRequested: number;
}

export interface AggregationResult {
  /** Timestamp shared by every row this pass wrote. */
  computedAt: string;
  /** Zones written, ranked by request count (desc). */
  zones: AggregatedZone[];
  /** Snapshot rows pruned by the retention sweep. */
  pruned: number;
  /** Convenience totals for the realtime feed payload. */
  totals: { zones: number; requests: number; scoops: number };
}

interface InsertedRow {
  cell_key: string;
  request_count: number;
  scoops_requested: number;
}

/**
 * Compute and persist one demand snapshot, then prune old ones. The insert and
 * prune run in a single transaction so a reader never sees a half-written pass.
 * Pure DB work — no realtime here; the caller (the cron route) publishes the
 * feed so this stays usable from any runtime, including a plain script.
 */
export async function runDemandAggregation(
  opts: AggregationOptions = {},
): Promise<AggregationResult> {
  const cell = opts.cellDegrees ?? DEFAULT_CELL_DEGREES;
  const min = opts.minCount ?? DEFAULT_MIN_COUNT;
  const retentionHours = opts.retentionHours ?? DEFAULT_RETENTION_HOURS;
  const computedAt = new Date();
  const computedAtIso = computedAt.toISOString();

  return db.transaction(async (tx) => {
    // Group on the snapped cell's X/Y *aliases* (not the raw expression) — this
    // mirrors the proven live clustering (getDemandClusters) and sidesteps
    // Postgres treating parameterised ST_SnapToGrid calls as distinct columns.
    // The outer select then formats those coords into the stable cell_key.
    const insertRes = await tx.execute(sql`
      INSERT INTO demand_zones (cell_key, centroid, request_count, scoops_requested, computed_at)
      SELECT
        to_char(cell_x, 'FM999990.000000') || ':' || to_char(cell_y, 'FM999990.000000') AS cell_key,
        centroid,
        request_count,
        scoops_requested,
        ${computedAtIso}::timestamptz AS computed_at
      FROM (
        SELECT
          ST_X(ST_SnapToGrid(location::geometry, ${cell})) AS cell_x,
          ST_Y(ST_SnapToGrid(location::geometry, ${cell})) AS cell_y,
          ST_Centroid(ST_Collect(location::geometry))::geography AS centroid,
          COUNT(*)::int AS request_count,
          COALESCE(SUM(quantity), 0)::int AS scoops_requested
        FROM scoop_requests
        WHERE status = 'requested'
          AND (expires_at IS NULL OR expires_at > now())
        GROUP BY cell_x, cell_y
        HAVING COUNT(*) >= ${min}
      ) z
      RETURNING cell_key, request_count, scoops_requested
    `);

    const inserted = Array.from(insertRes as unknown as Iterable<InsertedRow>);

    const pruneRes = await tx.execute(sql`
      DELETE FROM demand_zones
      WHERE computed_at < now() - make_interval(hours => ${retentionHours})
      RETURNING id
    `);
    const pruned = Array.from(pruneRes as unknown as Iterable<{ id: string }>).length;

    const zones: AggregatedZone[] = inserted
      .map((r) => ({
        cellKey: r.cell_key,
        requestCount: r.request_count,
        scoopsRequested: r.scoops_requested,
      }))
      .sort((a, b) => b.requestCount - a.requestCount);

    const totals = zones.reduce(
      (acc, z) => {
        acc.requests += z.requestCount;
        acc.scoops += z.scoopsRequested;
        return acc;
      },
      { zones: zones.length, requests: 0, scoops: 0 },
    );

    return { computedAt: computedAt.toISOString(), zones, pruned, totals };
  });
}

/**
 * The current materialised ranking: the rows from the most recent pass. Mirrors
 * `DemandCluster` so the dashboard/heatmap can read snapshots instead of
 * re-clustering live, but adds `computedAt` (snapshot freshness) and `label`.
 */
export interface DemandZoneSnapshot {
  cellKey: string;
  center: LngLat;
  label: string | null;
  count: number;
  quantity: number;
  computedAt: string;
}

interface SnapshotRow {
  cell_key: string;
  center: string;
  label: string | null;
  request_count: number;
  scoops_requested: number;
  computed_at: string | Date;
}

export async function getLatestDemandSnapshot(
  opts: { minCount?: number; limit?: number } = {},
): Promise<DemandZoneSnapshot[]> {
  const min = opts.minCount ?? 1;
  const limit = opts.limit ?? 200;

  const res = await db.execute(sql`
    SELECT
      cell_key,
      ST_AsGeoJSON(centroid) AS center,
      label,
      request_count,
      scoops_requested,
      computed_at
    FROM demand_zones
    WHERE computed_at = (SELECT MAX(computed_at) FROM demand_zones)
      AND request_count >= ${min}
    ORDER BY request_count DESC
    LIMIT ${limit}
  `);

  const rows = Array.from(res as unknown as Iterable<SnapshotRow>);
  return rows.map((r) => {
    const geo = JSON.parse(r.center) as { coordinates: [number, number] };
    return {
      cellKey: r.cell_key,
      center: { lng: geo.coordinates[0], lat: geo.coordinates[1] },
      label: r.label,
      count: r.request_count,
      quantity: r.scoops_requested,
      computedAt: new Date(r.computed_at as string).toISOString(),
    };
  });
}

/**
 * A single zone's demand trend, read from materialised history. Snaps the
 * clicked point to the grid in SQL (same expression the worker writes), matches
 * snapshots by `cell_key`, and buckets `request_count` into continuous windows
 * (peak per bucket — the headline a vendor cares about). Returns the same
 * `DemandTrendPoint` shape as the live trend (t28), so the chart can switch to
 * real history without UI changes. Empty array when no snapshots cover the cell.
 */
export async function getZoneSnapshotTrend(params: {
  point: LngLat;
  hours?: number;
  cellDegrees?: number;
  bucketMinutes?: number;
}): Promise<DemandTrendPoint[]> {
  const cell = params.cellDegrees ?? DEFAULT_CELL_DEGREES;
  const hours = params.hours ?? 6;
  const bucketMinutes = params.bucketMinutes ?? 60;
  const bucketMs = bucketMinutes * 60_000;

  const pointSnap = sql`ST_SnapToGrid(ST_SetSRID(ST_MakePoint(${params.point.lng}, ${params.point.lat}), 4326)::geometry, ${cell})`;

  const res = await db.execute(sql`
    SELECT computed_at, request_count
    FROM demand_zones
    WHERE cell_key = ${cellKeyExpr(pointSnap)}
      AND computed_at > now() - make_interval(hours => ${hours})
    ORDER BY computed_at ASC
  `);

  const rows = Array.from(
    res as unknown as Iterable<{ computed_at: string | Date; request_count: number }>,
  );
  if (rows.length === 0) return [];

  // Peak request_count per bucket — a zone is "hot" at its busiest, not its mean.
  const peak = new Map<number, number>();
  for (const r of rows) {
    const ms = new Date(r.computed_at as string).getTime();
    const bucket = Math.floor(ms / bucketMs) * bucketMs;
    peak.set(bucket, Math.max(peak.get(bucket) ?? 0, r.request_count));
  }

  // Continuous buckets across the window so the chart has no gaps.
  const now = Date.now();
  const curBucket = Math.floor(now / bucketMs) * bucketMs;
  const span = Math.ceil((hours * 3_600_000) / bucketMs);
  const trend: DemandTrendPoint[] = [];
  for (let i = span - 1; i >= 0; i--) {
    const ms = curBucket - i * bucketMs;
    trend.push({ bucket: new Date(ms).toISOString(), count: peak.get(ms) ?? 0 });
  }
  return trend;
}
