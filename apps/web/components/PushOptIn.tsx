'use client';

import { useEffect, useState } from 'react';
import { Button, Card, CardTitle, CardDescription } from '@scooproute/ui';

/** Convert a base64url VAPID key into the buffer the Push API expects. */
function urlBase64ToUint8Array(base64: string): BufferSource {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

type State = 'loading' | 'unsupported' | 'unconfigured' | 'off' | 'on' | 'denied';

/**
 * t38 — push opt-in. Probes /api/push/config; if push is configured and the
 * browser supports it, lets the user enable notifications (registers the service
 * worker, requests permission, subscribes, and stores the subscription). Renders
 * nothing intrusive when push isn't available, so the page is unaffected.
 */
export function PushOptIn() {
  const [state, setState] = useState<State>('loading');
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supported =
        typeof window !== 'undefined' &&
        'serviceWorker' in navigator &&
        'PushManager' in window &&
        'Notification' in window;
      if (!supported) {
        if (!cancelled) setState('unsupported');
        return;
      }
      try {
        const res = await fetch('/api/push/config');
        const cfg = (await res.json()) as { configured: boolean; publicKey: string | null };
        if (cancelled) return;
        if (!cfg.configured || !cfg.publicKey) {
          setState('unconfigured');
          return;
        }
        setPublicKey(cfg.publicKey);
        if (Notification.permission === 'denied') {
          setState('denied');
          return;
        }
        const reg = await navigator.serviceWorker.register('/sw.js');
        const existing = await reg.pushManager.getSubscription();
        if (!cancelled) setState(existing ? 'on' : 'off');
      } catch {
        if (!cancelled) setState('unconfigured');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function enable() {
    if (!publicKey || busy) return;
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setState(permission === 'denied' ? 'denied' : 'off');
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
      const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(json),
      });
      setState(res.ok ? 'on' : 'off');
    } catch {
      setState('off');
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    if (busy) return;
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch('/api/push/unsubscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setState('off');
    } finally {
      setBusy(false);
    }
  }

  // Stay invisible when push can't be offered.
  if (state === 'loading' || state === 'unsupported' || state === 'unconfigured') return null;

  return (
    <Card>
      <CardTitle>Notifications</CardTitle>
      {state === 'denied' ? (
        <CardDescription>
          Notifications are blocked in your browser settings. Re-enable them there to get alerts
          when a van is heading your way.
        </CardDescription>
      ) : (
        <>
          <CardDescription className="mb-md">
            Get a ping when a van accepts your area or a vendor replies.
          </CardDescription>
          {state === 'on' ? (
            <Button variant="outline" size="sm" onClick={() => void disable()} disabled={busy}>
              Turn off notifications
            </Button>
          ) : (
            <Button size="sm" onClick={() => void enable()} disabled={busy}>
              Enable notifications
            </Button>
          )}
        </>
      )}
    </Card>
  );
}
