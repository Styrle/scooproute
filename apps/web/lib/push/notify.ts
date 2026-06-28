import {
  getPushSubscriptionsForUser,
  deletePushSubscriptionByEndpoint,
} from '@scooproute/db';
import { sendPush, isPushConfigured, type PushPayload } from '@scooproute/push';
import { createLogger } from '@scooproute/logger';

const log = createLogger('lib/push/notify');

/**
 * Best-effort: deliver a notification to every browser a set of users has
 * subscribed (t38). Dead subscriptions (404/410) are pruned as we go. No-ops
 * when push isn't configured, and never throws into the caller — notifications
 * are a side-effect, not part of the request's success path.
 */
export async function notifyUsers(userIds: string[], payload: PushPayload): Promise<number> {
  if (!isPushConfigured() || userIds.length === 0) return 0;

  let delivered = 0;
  for (const userId of userIds) {
    let subs;
    try {
      subs = await getPushSubscriptionsForUser(userId);
    } catch (err) {
      log.warn('failed to load subscriptions', {
        userId,
        error: err instanceof Error ? err.message : String(err),
      });
      continue;
    }

    for (const sub of subs) {
      const res = await sendPush(
        { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
        payload,
      );
      if (res.ok) {
        delivered += 1;
      } else if (res.gone) {
        await deletePushSubscriptionByEndpoint(sub.endpoint).catch(() => {});
      }
    }
  }
  return delivered;
}
