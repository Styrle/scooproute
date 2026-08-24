import { BaseRest, FetchRequest } from 'ably/modular';
import type { TokenRequest } from 'ably';

let rest: BaseRest | null = null;

/** True when an Ably key is present. Callers should degrade gracefully otherwise. */
export function isRealtimeConfigured(): boolean {
  return !!process.env.ABLY_API_KEY;
}

/**
 * Built from Ably's *modular* entry point with only the `FetchRequest` plugin.
 *
 * The default `ably` import resolves to its Node build under a server webpack
 * target, which pulls in MsgPack → `bops`. That calls `new Function(...)` at
 * module load, and Cloudflare Workers forbid runtime code generation — it threw
 * `EvalError: Code generation from strings disallowed for this context` on
 * every request. Omitting the MsgPack plugin drops that path entirely; JSON is
 * the wire format instead, and the client talks over `fetch` rather than
 * node:http. It also tree-shakes to a fraction of the full SDK.
 */
function getRest(): BaseRest {
  const key = process.env.ABLY_API_KEY;
  if (!key) {
    throw new Error('Realtime is not configured (set ABLY_API_KEY).');
  }
  if (!rest) {
    rest = new BaseRest({ key, plugins: { FetchRequest } });
  }
  return rest;
}

/**
 * Mint a short-lived token request for a browser client (used by the token
 * endpoint). Clients authenticate with this instead of ever seeing the API key.
 */
export async function createTokenRequest(clientId: string): Promise<TokenRequest> {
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
