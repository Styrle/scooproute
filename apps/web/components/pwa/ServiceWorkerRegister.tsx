'use client';

import { useEffect } from 'react';

/**
 * t55 — register the service worker on app load so the offline shell and install
 * prompt work without waiting on push opt-in. PushOptIn reuses this same
 * registration (`navigator.serviceWorker.ready`). Renders nothing.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    // Don't fight HMR in dev; the SW is a production concern.
    if (process.env.NODE_ENV !== 'production') return;
    const onLoad = () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        /* registration is best-effort */
      });
    };
    if (document.readyState === 'complete') onLoad();
    else window.addEventListener('load', onLoad, { once: true });
    return () => window.removeEventListener('load', onLoad);
  }, []);

  return null;
}
