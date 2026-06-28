/**
 * Channel naming for the realtime loop (Phase 3). Centralised so publishers and
 * subscribers across tasks (t34 van location, t35 ETA, t37 demand feed, t38
 * push) can't drift apart.
 */
export const channels = {
  /** A vendor's live van position broadcast (t34/t36). */
  vanLocation: (vendorId: string) => `van:${vendorId}:location`,
  /** A single customer's personal events: accepted, approaching, arriving (t35/t38). */
  customer: (customerId: string) => `customer:${customerId}`,
  /**
   * A customer↔vendor message thread (t39). Ordered ids keep the name identical
   * for both parties regardless of who opens it.
   */
  conversation: (customerId: string, vendorId: string) => `convo:${customerId}:${vendorId}`,
  /** Per-zone demand updates (t37). */
  demandZone: (zoneId: string) => `demand:zone:${zoneId}`,
  /** Area-wide demand summary feed for vendor dashboards (t37). */
  demandFeed: () => 'demand:feed',
} as const;
