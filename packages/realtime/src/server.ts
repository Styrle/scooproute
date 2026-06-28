import * as Ably from 'ably';

let rest: Ably.Rest | null = null;

/** True when an Ably key is present. Callers should degrade gracefully otherwise. */
export function isRealtimeConfigured(): boolean {
  return !!process.env.ABLY_API_KEY;
}

function getRest(): Ably.Rest {
  const key = process.env.ABLY_API_KEY;
  if (!key) {
    throw new Error('Realtime is not configured (set ABLY_API_KEY).');
  }
  if (!rest) {
    rest = new Ably.Rest({ key });
  }
  return rest;
}

/**
 * Mint a short-lived token request for a browser client (used by the token
 * endpoint). Clients authenticate with this instead of ever seeing the API key.
 */
export async function createTokenRequest(clientId: string): Promise<Ably.TokenRequest> {
  return getRest().auth.createTokenRequest({ clientId });
}

/**
 * Server-side publish to a channel. No-ops and returns false when realtime
 * isn't configured, so callers (t34/t37) never need to branch on env.
 */
export async function publish(channel: string, event: string, data: unknown): Promise<boolean> {
  if (!isRealtimeConfigured()) return false;
  await getRest().channels.get(channel).publish(event, data);
  return true;
}
