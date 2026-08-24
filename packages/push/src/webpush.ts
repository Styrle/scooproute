/**
 * Web Push over WebCrypto — RFC 8291 (aes128gcm message encryption) and
 * RFC 8292 (VAPID authentication).
 *
 * This replaces the `web-push` npm package, which reaches for node:https and
 * crypto.createECDH; neither is available on Cloudflare Workers. Everything
 * here uses only `crypto.subtle` and `fetch`, so it runs unchanged on Workers,
 * Node 18+ and the edge runtimes.
 */

const encoder = new TextEncoder();

/**
 * WebCrypto and fetch only accept ArrayBuffer-backed views. Bare `Uint8Array`
 * widens to the SharedArrayBuffer-compatible form, so every helper below is
 * explicit that it allocates and returns a plain one.
 */
type Bytes = Uint8Array<ArrayBuffer>;

/** Single-record payloads only; this is also the push services' body ceiling. */
const RECORD_SIZE = 4096;
const AES_GCM_TAG_BYTES = 16;
const PADDING_DELIMITER_BYTES = 1;

/** Largest JSON payload that still fits one aes128gcm record. */
export const MAX_PAYLOAD_BYTES = RECORD_SIZE - AES_GCM_TAG_BYTES - PADDING_DELIMITER_BYTES;

/** Base64url (padded or not) to bytes. */
export function b64urlDecode(input: string): Bytes {
  const b64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), '=');
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

/** Bytes to unpadded base64url. */
export function b64urlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i] as number);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function concat(...parts: Uint8Array[]): Bytes {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

async function hmacSha256(key: Bytes, data: Bytes): Promise<Bytes> {
  const imported = await crypto.subtle.importKey(
    'raw',
    key,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', imported, data));
}

/**
 * HKDF as both RFCs use it: extract with `salt`, then expand exactly one
 * SHA-256 block and truncate. Every derivation here needs at most 32 bytes.
 */
async function hkdf(salt: Bytes, ikm: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const prk = await hmacSha256(salt, ikm);
  const okm = await hmacSha256(prk, concat(info, Uint8Array.of(1)));
  return okm.slice(0, length);
}

export interface VapidKeys {
  /** A `mailto:` or `https:` URL identifying the sender. */
  subject: string;
  /** base64url, 65-byte uncompressed P-256 point. */
  publicKey: string;
  /** base64url, 32-byte P-256 private scalar. */
  privateKey: string;
}

/**
 * WebCrypto has no "raw" import for EC private keys, so rebuild the JWK from
 * the raw scalar plus the X/Y already carried by the public key.
 */
async function importVapidSigningKey(keys: VapidKeys): Promise<CryptoKey> {
  const publicKey = b64urlDecode(keys.publicKey);
  if (publicKey.length !== 65 || publicKey[0] !== 0x04) {
    throw new Error('VAPID_PUBLIC_KEY must be a 65-byte uncompressed P-256 point (base64url).');
  }
  const privateScalar = b64urlDecode(keys.privateKey);
  if (privateScalar.length !== 32) {
    throw new Error('VAPID_PRIVATE_KEY must be a 32-byte P-256 scalar (base64url).');
  }

  return crypto.subtle.importKey(
    'jwk',
    {
      kty: 'EC',
      crv: 'P-256',
      x: b64urlEncode(publicKey.slice(1, 33)),
      y: b64urlEncode(publicKey.slice(33, 65)),
      d: b64urlEncode(privateScalar),
      ext: false,
    },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
}

/**
 * RFC 8292 — the `Authorization: vapid t=<jwt>, k=<public key>` header. The JWT
 * is scoped to the push service's origin so a leaked token can't be replayed
 * against a different service.
 */
async function vapidAuthorization(
  audience: string,
  keys: VapidKeys,
  nowSeconds: number,
): Promise<string> {
  const header = b64urlEncode(encoder.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const payload = b64urlEncode(
    encoder.encode(
      JSON.stringify({
        aud: audience,
        // The spec caps this at 24h; 12h leaves room for clock skew.
        exp: nowSeconds + 12 * 60 * 60,
        sub: keys.subject,
      }),
    ),
  );
  const signingInput = `${header}.${payload}`;
  const signingKey = await importVapidSigningKey(keys);
  // WebCrypto returns the raw r||s pair, which is exactly ES256's encoding.
  const signature = new Uint8Array(
    await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      signingKey,
      encoder.encode(signingInput),
    ),
  );

  return `vapid t=${signingInput}.${b64urlEncode(signature)}, k=${keys.publicKey}`;
}

/**
 * RFC 8291 — encrypt one record under a key derived from an ephemeral ECDH
 * exchange with the subscriber's public key, salted by their auth secret.
 */
async function encryptPayload(
  plaintext: Bytes,
  uaPublicKey: Bytes,
  authSecret: Bytes,
): Promise<Bytes> {
  const salt = crypto.getRandomValues(new Uint8Array(16));

  const asKeyPair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ])) as CryptoKeyPair;
  const asPublicKey = new Uint8Array(await crypto.subtle.exportKey('raw', asKeyPair.publicKey));

  const uaKey = await crypto.subtle.importKey(
    'raw',
    uaPublicKey,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );
  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, asKeyPair.privateKey, 256),
  );

  // The auth secret salts the ECDH output; key_info binds both public keys into
  // the derivation so the result is unique to this sender/subscriber pair.
  const keyInfo = concat(encoder.encode('WebPush: info\0'), uaPublicKey, asPublicKey);
  const ikm = await hkdf(authSecret, sharedSecret, keyInfo, 32);

  const contentKey = await hkdf(salt, ikm, encoder.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, encoder.encode('Content-Encoding: nonce\0'), 12);

  const aesKey = await crypto.subtle.importKey('raw', contentKey, { name: 'AES-GCM' }, false, [
    'encrypt',
  ]);
  // 0x02 marks the last (and here, only) record.
  const padded = concat(plaintext, Uint8Array.of(0x02));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aesKey, padded),
  );

  // aes128gcm header: salt(16) || record size(4, big-endian) || key id len(1).
  const header = new Uint8Array(21);
  header.set(salt, 0);
  header[16] = (RECORD_SIZE >>> 24) & 0xff;
  header[17] = (RECORD_SIZE >>> 16) & 0xff;
  header[18] = (RECORD_SIZE >>> 8) & 0xff;
  header[19] = RECORD_SIZE & 0xff;
  header[20] = asPublicKey.length;

  return concat(header, asPublicKey, ciphertext);
}

/** The values a browser hands over when it subscribes. */
export interface WebPushSubscription {
  endpoint: string;
  /** base64url subscriber public key. */
  p256dh: string;
  /** base64url subscriber auth secret. */
  auth: string;
}

export interface WebPushResponse {
  status: number;
  ok: boolean;
  /** Push service error text; empty on success. */
  body: string;
}

/**
 * Encrypt `payload` for one subscription and POST it to the push service.
 * Resolves with the service's status — callers decide what 404/410 means.
 */
export async function sendWebPush(
  subscription: WebPushSubscription,
  payload: string,
  keys: VapidKeys,
  options?: { ttlSeconds?: number },
): Promise<WebPushResponse> {
  const plaintext = encoder.encode(payload);
  if (plaintext.length > MAX_PAYLOAD_BYTES) {
    throw new Error(
      `Push payload is ${plaintext.length} bytes; the limit is ${MAX_PAYLOAD_BYTES}.`,
    );
  }

  const body = await encryptPayload(
    plaintext,
    b64urlDecode(subscription.p256dh),
    b64urlDecode(subscription.auth),
  );
  const authorization = await vapidAuthorization(
    new URL(subscription.endpoint).origin,
    keys,
    Math.floor(Date.now() / 1000),
  );

  const res = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      authorization,
      'content-encoding': 'aes128gcm',
      'content-type': 'application/octet-stream',
      // 28 days, matching web-push's default.
      ttl: String(options?.ttlSeconds ?? 2419200),
    },
    body,
  });

  return {
    status: res.status,
    ok: res.ok,
    body: res.ok ? '' : await res.text().catch(() => ''),
  };
}
