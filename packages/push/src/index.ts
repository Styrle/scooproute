import { sendWebPush, type VapidKeys } from './webpush';

/**
 * Web Push (VAPID) wrapper for t38. Env-gated like the realtime gateway: with no
 * VAPID keys configured, `isPushConfigured()` is false and `sendPush` no-ops, so
 * every caller works unchanged whether or not push is set up.
 *
 * The protocol lives in ./webpush.ts, implemented on WebCrypto + fetch. It used
 * to be the `web-push` package, which needs node:https and crypto.createECDH —
 * neither exists on Cloudflare Workers.
 *
 * Required env (generate a keypair with `npx web-push generate-vapid-keys`):
 *   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (a mailto: or https: URL)
 * The public key is also exposed to the browser as NEXT_PUBLIC_VAPID_PUBLIC_KEY.
 */

export function isPushConfigured(): boolean {
  return (
    !!process.env.VAPID_PUBLIC_KEY && !!process.env.VAPID_PRIVATE_KEY && !!process.env.VAPID_SUBJECT
  );
}

/**
 * Read the keys per call rather than caching them at module load — on Workers
 * `process.env` is only populated once a request is in flight.
 */
function vapidKeys(): VapidKeys {
  return {
    subject: process.env.VAPID_SUBJECT as string,
    publicKey: process.env.VAPID_PUBLIC_KEY as string,
    privateKey: process.env.VAPID_PRIVATE_KEY as string,
  };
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

export type PushResult = { ok: true } | { ok: false; gone: boolean; error: string };

/**
 * Send one notification. Returns `{ ok: false, gone: true }` when the push
 * service reports the subscription is dead (404/410) so the caller can prune it.
 * Never throws; unconfigured push returns `{ ok: false, gone: false }`.
 */
export async function sendPush(sub: PushKeys, payload: PushPayload): Promise<PushResult> {
  if (!isPushConfigured()) return { ok: false, gone: false, error: 'not configured' };

  try {
    const res = await sendWebPush(sub, JSON.stringify(payload), vapidKeys());
    if (res.ok) return { ok: true };

    const gone = res.status === 404 || res.status === 410;
    return {
      ok: false,
      gone,
      error: `push service responded ${res.status}${res.body ? `: ${res.body}` : ''}`,
    };
  } catch (err) {
    return {
      ok: false,
      gone: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
