import { sql } from 'drizzle-orm';
import { db } from '../client';
import type { LngLat } from '../types/geography';

export interface OnlineVan {
  vendorId: string;
  truckName: string;
  location: LngLat;
}

interface VanRow {
  id: string;
  truck_name: string;
  loc: string;
}

/**
 * Vendors currently online with a known position (t34). Customers render these
 * as the initial set of vans, then subscribe to each van's channel for live
 * movement (t36).
 *
 * t41 — a vendor is only "online" if their heartbeat is fresh. `last_seen_at` is
 * bumped by the heartbeat (and by location persists) while the portal is open;
 * a van that stopped reporting (tab closed, lost signal) ages out here even
 * before the cleanup job flips its durable flag, so the map self-heals. The
 * window is deliberately several heartbeats long to tolerate a missed beat.
 */
export async function getOnlineVans(
  opts: { staleAfterSeconds?: number } = {},
): Promise<OnlineVan[]> {
  const staleAfter = opts.staleAfterSeconds ?? 120;
  const res = await db.execute(sql`
    SELECT id, truck_name, ST_AsGeoJSON(location::geometry) AS loc
    FROM vendor_profiles
    WHERE is_online = true
      AND location IS NOT NULL
      AND last_seen_at IS NOT NULL
      AND last_seen_at > now() - make_interval(secs => ${staleAfter})
  `);
  const rows = Array.from(res as unknown as Iterable<VanRow>);
  return rows.map((r) => {
    const g = JSON.parse(r.loc) as { coordinates: [number, number] };
    return {
      vendorId: r.id,
      truckName: r.truck_name,
      location: { lng: g.coordinates[0], lat: g.coordinates[1] },
    };
  });
}
