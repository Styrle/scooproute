import { getRedis } from './client';
import { keys } from './keys';

/** True when Upstash credentials are present, so callers can skip Redis cleanly. */
export function isRedisConfigured(): boolean {
  return !!process.env.UPSTASH_REDIS_REST_URL && !!process.env.UPSTASH_REDIS_REST_TOKEN;
}

/**
 * Add or remove a vendor from the online presence set (t24). The durable source
 * of truth is `vendor_profiles.is_online` in Postgres; this set is the fast
 * lookup layer the realtime loop (Phase 3) reads. No-ops and returns `false`
 * when Redis isn't configured, so presence still works in DB-only dev setups.
 */
export async function setVendorOnline(vendorId: string, online: boolean): Promise<boolean> {
  if (!isRedisConfigured()) return false;
  const redis = getRedis();
  if (online) {
    await redis.sadd(keys.onlineVendors, vendorId);
  } else {
    await redis.srem(keys.onlineVendors, vendorId);
  }
  return true;
}

/**
 * Remove several vendors from the online set at once (t41 stale-cleanup). The
 * durable offline flag is written in Postgres by the cleanup job; this mirrors
 * the eviction into Redis so the fast lookup layer doesn't keep serving vans the
 * job just dropped. No-ops without Redis. Returns the number removed (0 when
 * unconfigured or the list is empty).
 */
export async function removeVendorsOnline(vendorIds: string[]): Promise<number> {
  if (!isRedisConfigured() || vendorIds.length === 0) return 0;
  const redis = getRedis();
  return redis.srem(keys.onlineVendors, ...vendorIds);
}
