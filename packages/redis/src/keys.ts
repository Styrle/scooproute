/** Centralised Redis key scheme so namespaces stay consistent across the app. */
export const keys = {
  /** Latest known position of a vendor's van (string-encoded LngLat). */
  vendorLocation: (vendorId: string) => `vendor:${vendorId}:loc`,
  /** Sorted/standard set of currently-online vendor ids (presence). */
  onlineVendors: 'vendors:online',
  /** Rolling demand counter for an aggregated zone. */
  zoneDemand: (zoneId: string) => `zone:${zoneId}:count`,
} as const;
