import { pgTable, text, uuid, integer, timestamp, index } from 'drizzle-orm/pg-core';
import { geographyPoint } from '../types/geography';

/**
 * Aggregated demand snapshot — the ranked zones vendors see. Populated by the
 * demand-aggregation job (t37), which runs the same snap-to-grid clustering used
 * live (t18) and *materialises* one row per zone per run.
 *
 * Each aggregation pass writes a batch of rows sharing one `computedAt`, so the
 * table is append-only history: the newest `computedAt` is the current ranking,
 * and rows with the same `cellKey` across passes form a zone's trend over time
 * (backing the t28 demand-trend chart with real history). The worker prunes rows
 * older than its retention window so the table stays bounded.
 *
 * `cellKey` is the stable id of the snapped grid cell (matches the live cluster
 * id), so a zone is identifiable across passes even as its member pins churn.
 */
export const demandZones = pgTable(
  'demand_zones',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    /** Stable id of the snapped grid cell this snapshot is for. */
    cellKey: text('cell_key').notNull(),
    /** Centroid of the cell's live pins at compute time. */
    centroid: geographyPoint('centroid').notNull(),
    /** Optional human label (reverse-geocoded street/area), filled later. */
    label: text('label'),
    /** Live requests in the cell at compute time. */
    requestCount: integer('request_count').notNull().default(0),
    /** Summed requested quantity — feeds the per-zone revenue estimate (t29). */
    scoopsRequested: integer('scoops_requested').notNull().default(0),
    /** When this aggregation pass ran. Shared across a pass's batch of rows. */
    computedAt: timestamp('computed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    centroidIdx: index('demand_zones_centroid_idx').using('gist', t.centroid),
    // Newest-snapshot reads and per-cell trend lookups.
    computedAtIdx: index('demand_zones_computed_at_idx').on(t.computedAt),
    cellComputedIdx: index('demand_zones_cell_computed_idx').on(t.cellKey, t.computedAt),
  }),
);

export type DemandZone = typeof demandZones.$inferSelect;
export type NewDemandZone = typeof demandZones.$inferInsert;
