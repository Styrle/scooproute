import { sql } from 'drizzle-orm';
import { db } from '../client';

/**
 * t41 — presence + stale cleanup.
 *
 * A scheduled sweep that keeps the durable state honest between heartbeats:
 *   1. flips vendors whose heartbeat went stale from online → offline, and
 *   2. expires `requested` demand pins whose TTL has passed (or that are older
 *      than a hard ceiling when they carry no TTL).
 *
 * Reads already tolerate staleness (getOnlineVans windows on `last_seen_at`;
 * demand queries filter on `expires_at`), so this is the janitor that makes the
 * stored state match what readers show — shrinking the working set, keeping the
 * vendor "online" list and "active zones" counts truthful, and freeing expired
 * pins from aggregation. Returns the ids it took offline so the caller can mirror
 * the eviction into Redis.
 */

/** No heartbeat within this window ⇒ treat the vendor as gone. */
const DEFAULT_VENDOR_STALE_SECONDS = 120;
/** Untimed `requested` pins older than this are swept regardless. */
const DEFAULT_MAX_PIN_AGE_HOURS = 24;

export interface StaleCleanupOptions {
  /** Seconds since last heartbeat after which an online vendor is dropped. */
  vendorStaleSeconds?: number;
  /** Hours after which a TTL-less `requested` pin is force-expired. */
  maxPinAgeHours?: number;
}

export interface StaleCleanupResult {
  /** Vendor profile ids flipped offline this pass. */
  vendorsOffline: string[];
  /** `requested` pins moved to `expired` this pass. */
  pinsExpired: number;
}

export async function runStaleCleanup(
  opts: StaleCleanupOptions = {},
): Promise<StaleCleanupResult> {
  const vendorStale = opts.vendorStaleSeconds ?? DEFAULT_VENDOR_STALE_SECONDS;
  const maxPinAge = opts.maxPinAgeHours ?? DEFAULT_MAX_PIN_AGE_HOURS;

  return db.transaction(async (tx) => {
    // 1) Drop vendors whose heartbeat lapsed (or who never reported one).
    const vendorsRes = await tx.execute(sql`
      UPDATE vendor_profiles
      SET is_online = false, updated_at = now()
      WHERE is_online = true
        AND (
          last_seen_at IS NULL
          OR last_seen_at < now() - make_interval(secs => ${vendorStale})
        )
      RETURNING id
    `);
    const vendorsOffline = Array.from(
      vendorsRes as unknown as Iterable<{ id: string }>,
    ).map((r) => r.id);

    // 2) Expire stale demand pins: past their TTL, or untimed but very old.
    const pinsRes = await tx.execute(sql`
      UPDATE scoop_requests
      SET status = 'expired'
      WHERE status = 'requested'
        AND (
          (expires_at IS NOT NULL AND expires_at < now())
          OR (expires_at IS NULL AND created_at < now() - make_interval(hours => ${maxPinAge}))
        )
      RETURNING id
    `);
    const pinsExpired = Array.from(pinsRes as unknown as Iterable<{ id: string }>).length;

    return { vendorsOffline, pinsExpired };
  });
}
