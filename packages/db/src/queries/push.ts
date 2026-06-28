import { and, eq } from 'drizzle-orm';
import { db } from '../client';
import { pushSubscriptions, type PushSubscriptionRow } from '../schema/push';

/**
 * Store (or refresh) a browser's push subscription for a user (t38). Keyed by
 * the unique endpoint: re-subscribing the same browser updates its keys and
 * re-points it at the current user rather than duplicating.
 */
export async function upsertPushSubscription(params: {
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}): Promise<void> {
  await db
    .insert(pushSubscriptions)
    .values(params)
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: { userId: params.userId, p256dh: params.p256dh, auth: params.auth },
    });
}

/** All push subscriptions for a user (one per browser/device). */
export async function getPushSubscriptionsForUser(
  userId: string,
): Promise<PushSubscriptionRow[]> {
  return db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
}

/** Remove a subscription for a user (explicit opt-out). */
export async function deletePushSubscription(userId: string, endpoint: string): Promise<void> {
  await db
    .delete(pushSubscriptions)
    .where(
      and(eq(pushSubscriptions.userId, userId), eq(pushSubscriptions.endpoint, endpoint)),
    );
}

/** Remove a dead subscription by endpoint (push service reported it gone). */
export async function deletePushSubscriptionByEndpoint(endpoint: string): Promise<void> {
  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
}
