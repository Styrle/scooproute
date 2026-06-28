import webpush from 'web-push';

/**
 * Web Push (VAPID) wrapper for t38. Env-gated like the realtime gateway: with no
 * VAPID keys configured, `isPushConfigured()` is false and `sendPush` no-ops, so
 * every caller works unchanged whether or not push is set up.
 *
 * Required env (generate a keypair with `npx web-push generate-vapid-keys`):
 *   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (a mailto: or https: URL)
 * The public key is also exposed to the browser as NEXT_PUBLIC_VAPID_PUBLIC_KEY.
 */

let configured = false;

export function isPushConfigured(): boolean {
  return (
    !!process.env.VAPID_PUBLIC_KEY &&
    !!process.env.VAPID_PRIVATE_KEY &&
    !!process.env.VAPID_SUBJECT
  );
}

function ensureVapid(): void {
  if (configured) return;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT as string,
    process.env.VAPID_PUBLIC_KEY as string,
    process.env.VAPID_PRIVATE_KEY as string,
  );
  configured = true;
}

/** The encryption keys a browser supplies when subscribing. */
export interface PushKeys {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushPayload {
  title: string;
  body: string;
  /** Path to open when the notification is clicked. */
  url?: string;
  /** Coalesce notifications that share a tag (e.g. one per conversation). */
  tag?: string;
}

export type PushResult =
  | { ok: true }
  | { ok: false; gone: boolean; error: string };

/**
 * Send one notification. Returns `{ ok: false, gone: true }` when the push
 * service reports the subscription is dead (404/410) so the caller can prune it.
 * Never throws; unconfigured push returns `{ ok: false, gone: false }`.
 */
export async function sendPush(sub: PushKeys, payload: PushPayload): Promise<PushResult> {
  if (!isPushConfigured()) return { ok: false, gone: false, error: 'not configured' };
  ensureVapid();
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
    );
    return { ok: true };
  } catch (err) {
    const statusCode =
      typeof err === 'object' && err !== null && 'statusCode' in err
        ? (err as { statusCode?: number }).statusCode
        : undefined;
    const gone = statusCode === 404 || statusCode === 410;
    return { ok: false, gone, error: err instanceof Error ? err.message : String(err) };
  }
}
