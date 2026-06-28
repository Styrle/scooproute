export { db, type DB } from './client';
export * from './schema';
export * from './geo';
export { geographyPoint, type LngLat } from './types/geography';
export {
  getDemandClusters,
  getDemandSummary,
  getZoneDetail,
  acceptZoneForVendor,
  completeZoneForVendor,
  getVendorAveragePriceCents,
  type DemandCluster,
  type DemandClusterOptions,
  type DemandSummary,
  type ZoneDetail,
  type ZoneRequest,
  type DemandTrendPoint,
} from './queries/demand';
export {
  runDemandAggregation,
  getLatestDemandSnapshot,
  getZoneSnapshotTrend,
  type AggregationOptions,
  type AggregationResult,
  type AggregatedZone,
  type DemandZoneSnapshot,
} from './queries/aggregate';
export {
  runStaleCleanup,
  type StaleCleanupOptions,
  type StaleCleanupResult,
} from './queries/cleanup';
export {
  getThread,
  createMessage,
  markThreadRead,
  customerVendorLinked,
  listCustomerConversations,
  listVendorConversations,
  getVendorParty,
  type ThreadMessage,
  type Conversation,
  type MessageSender,
} from './queries/messages';
export {
  upsertPushSubscription,
  getPushSubscriptionsForUser,
  deletePushSubscription,
  deletePushSubscriptionByEndpoint,
} from './queries/push';
export {
  listFavourites,
  addFavourite,
  removeFavourite,
  type Favourites,
  type FavouriteVendor,
  type FavouriteKind,
} from './queries/favourites';
export {
  getCustomerRequestHistory,
  getActiveRequestCount,
  cancelRequestForCustomer,
  type RequestHistoryItem,
} from './queries/requests';
export {
  listPayableForCustomer,
  getMatchedRequestForOrder,
  createOrder,
  getOrderForCustomer,
  getOrderBySession,
  markOrderPaidBySession,
  markOrderPaidById,
  markOrdersFulfilledByRequestIds,
  cancelPendingOrderForCustomer,
  getVendorOrder,
  markOrderRefunded,
  getVendorSalesReport,
  getVendorEarnings,
  getCustomerReceipts,
  getReceiptBySessionForCustomer,
  DEFAULT_DAILY_GOAL_CENTS,
  type PayableRequest,
  type VendorEarnings,
  type Receipt,
  type SalesRow,
  type SalesReport,
  type FlavourTotal,
} from './queries/orders';
export {
  createReview,
  getVendorRatingSummary,
  type VendorRatingSummary,
} from './queries/reviews';
export { getMenuItems } from './queries/menu';
export { getOnlineVans, type OnlineVan } from './queries/vans';
