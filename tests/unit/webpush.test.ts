import { afterEach, describe, expect, it } from 'vitest';
import {
  b64urlDecode,
  b64urlEncode,
  sendWebPush,
  MAX_PAYLOAD_BYTES,
  type VapidKeys,
} from '../../packages/push/src/webpush';

/**
 * These cover the hand-rolled RFC 8291 / RFC 8292 implementation that replaced
 * the `web-push` package (which can't run on Cloudflare Workers). The
 * interesting property is that a *real* subscriber can decrypt what we send, so
 * the test plays the browser's side: it generates a subscription keypair,
 * captures the request body, and re-derives the keys independently rather than
 * reusing our helpers.
 */

const encoder = new TextEncoder();
const ENDPOINT = 'https://fcm.googleapis.com/fcm/send/abc123';

function concat(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

async function hmac(key: Uint8Array, data: Uint8Array): Promise<Uint8Array<ArrayBuffer>> {
  const imported = await crypto.subtle.importKey(
    'raw',
    key,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', imported, data));
}

/** A browser subscription: a P-256 keypair plus a 16-byte auth secret. */
async function makeSubscription() {
  const keyPair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ])) as CryptoKeyPair;
  const publicKey = new Uint8Array(await crypto.subtle.exportKey('raw', keyPair.publicKey));
  const authSecret = crypto.getRandomValues(new Uint8Array(16));
  return {
    privateKey: keyPair.privateKey,
    publicKey,
    authSecret,
    subscription: {
      endpoint: ENDPOINT,
      p256dh: b64urlEncode(publicKey),
      auth: b64urlEncode(authSecret),
    },
  };
}

/** An application-server VAPID keypair, in the base64url form the env vars use. */
async function makeVapidKeys(): Promise<VapidKeys & { verifyKey: CryptoKey }> {
  const keyPair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair;
  const publicKey = new Uint8Array(await crypto.subtle.exportKey('raw', keyPair.publicKey));
  const jwk = await crypto.subtle.exportKey('jwk', keyPair.privateKey);
  return {
    subject: 'mailto:hello@scooproute.app',
    publicKey: b64urlEncode(publicKey),
    privateKey: jwk.d as string,
    verifyKey: keyPair.publicKey,
  };
}

/** Swap in a fetch that records the outgoing request and reports success. */
function captureFetch(status = 201) {
  const calls: { url: string; headers: Headers; body: Uint8Array }[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({
      url: String(input),
      headers: new Headers(init?.headers),
      body: new Uint8Array(init?.body as ArrayBuffer),
    });
    return new Response(null, { status });
  }) as typeof fetch;
  return calls;
}

/** The receiver's half of RFC 8291, written independently of the sender. */
async function decryptAsSubscriber(
  body: Uint8Array,
  subscriberPrivateKey: CryptoKey,
  subscriberPublicKey: Uint8Array,
  authSecret: Uint8Array,
): Promise<string> {
  const salt = body.slice(0, 16);
  const keyIdLength = body[20] as number;
  const senderPublicKey = body.slice(21, 21 + keyIdLength);
  const ciphertext = body.slice(21 + keyIdLength);

  const senderKey = await crypto.subtle.importKey(
    'raw',
    senderPublicKey,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );
  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: senderKey }, subscriberPrivateKey, 256),
  );

  const keyInfo = concat(encoder.encode('WebPush: info\0'), subscriberPublicKey, senderPublicKey);
  const ikm = await hmac(await hmac(authSecret, sharedSecret), concat(keyInfo, Uint8Array.of(1)));

  const prk = await hmac(salt, ikm);
  const cek = (
    await hmac(prk, concat(encoder.encode('Content-Encoding: aes128gcm\0'), Uint8Array.of(1)))
  ).slice(0, 16);
  const nonce = (
    await hmac(prk, concat(encoder.encode('Content-Encoding: nonce\0'), Uint8Array.of(1)))
  ).slice(0, 12);

  const aesKey = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['decrypt']);
  const plaintext = new Uint8Array(
    await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, aesKey, ciphertext),
  );

  // Strip the RFC 8188 padding delimiter (0x02 on the last record).
  expect(plaintext[plaintext.length - 1]).toBe(0x02);
  return new TextDecoder().decode(plaintext.slice(0, -1));
}

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

describe('web push encryption (RFC 8291)', () => {
  it('produces a body the subscriber can decrypt back to the payload', async () => {
    const sub = await makeSubscription();
    const vapid = await makeVapidKeys();
    const calls = captureFetch();
    const payload = JSON.stringify({ title: '🍦 Van nearby', body: '2 scoops waiting' });

    const res = await sendWebPush(sub.subscription, payload, vapid);

    expect(res.ok).toBe(true);
    expect(calls).toHaveLength(1);
    const call = calls[0]!;

    const decrypted = await decryptAsSubscriber(
      call.body,
      sub.privateKey,
      sub.publicKey,
      sub.authSecret,
    );
    expect(decrypted).toBe(payload);
  });

  it('sends the headers push services require', async () => {
    const sub = await makeSubscription();
    const vapid = await makeVapidKeys();
    const calls = captureFetch();

    await sendWebPush(sub.subscription, '{}', vapid, { ttlSeconds: 60 });

    const call = calls[0]!;
    expect(call.url).toBe(ENDPOINT);
    expect(call.headers.get('content-encoding')).toBe('aes128gcm');
    expect(call.headers.get('content-type')).toBe('application/octet-stream');
    expect(call.headers.get('ttl')).toBe('60');
    // Header: salt(16) + record size(4) + key id length(1) + a P-256 point(65).
    expect(call.body.length).toBeGreaterThan(86);
    expect(call.body[20]).toBe(65);
  });

  it('uses a fresh salt and ephemeral key per send', async () => {
    const sub = await makeSubscription();
    const vapid = await makeVapidKeys();
    const calls = captureFetch();

    await sendWebPush(sub.subscription, '{"a":1}', vapid);
    await sendWebPush(sub.subscription, '{"a":1}', vapid);

    const [first, second] = [calls[0]!.body, calls[1]!.body];
    expect(b64urlEncode(first.slice(0, 16))).not.toBe(b64urlEncode(second.slice(0, 16)));
    expect(b64urlEncode(first.slice(21, 86))).not.toBe(b64urlEncode(second.slice(21, 86)));
  });

  it('refuses a payload too large for one record', async () => {
    const sub = await makeSubscription();
    const vapid = await makeVapidKeys();
    captureFetch();

    await expect(
      sendWebPush(sub.subscription, 'x'.repeat(MAX_PAYLOAD_BYTES + 1), vapid),
    ).rejects.toThrow(/limit is/);
  });

  it('reports a dead subscription without throwing', async () => {
    const sub = await makeSubscription();
    const vapid = await makeVapidKeys();
    captureFetch(410);

    const res = await sendWebPush(sub.subscription, '{}', vapid);
    expect(res.ok).toBe(false);
    expect(res.status).toBe(410);
  });
});

describe('VAPID authorization (RFC 8292)', () => {
  it('signs a JWT the push service can verify with the advertised public key', async () => {
    const sub = await makeSubscription();
    const vapid = await makeVapidKeys();
    const calls = captureFetch();

    await sendWebPush(sub.subscription, '{}', vapid);

    const header = calls[0]!.headers.get('authorization') ?? '';
    const match = /^vapid t=([^,]+), k=(.+)$/.exec(header);
    expect(match).not.toBeNull();
    const [, jwt, advertisedKey] = match as RegExpExecArray;
    expect(advertisedKey).toBe(vapid.publicKey);

    const [encHeader, encPayload, encSignature] = (jwt as string).split('.');
    const valid = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      vapid.verifyKey,
      b64urlDecode(encSignature as string),
      encoder.encode(`${encHeader}.${encPayload}`),
    );
    expect(valid).toBe(true);

    expect(JSON.parse(new TextDecoder().decode(b64urlDecode(encHeader as string)))).toEqual({
      typ: 'JWT',
      alg: 'ES256',
    });
    const claims = JSON.parse(new TextDecoder().decode(b64urlDecode(encPayload as string)));
    // Scoped to the push service origin, not the full endpoint.
    expect(claims.aud).toBe('https://fcm.googleapis.com');
    expect(claims.sub).toBe('mailto:hello@scooproute.app');
    expect(claims.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
    expect(claims.exp).toBeLessThanOrEqual(Math.floor(Date.now() / 1000) + 24 * 60 * 60);
  });
});
