'use client';

import { useEffect, useRef } from 'react';
import { useChannel, channels } from '@scooproute/realtime/react';
import { useVendorShift } from './ShiftContext';

const PERSIST_INTERVAL_MS = 15_000;

/**
 * t34 — while the vendor is online, watch GPS and broadcast position to their
 * van channel over Ably (low-latency live tracking), persisting a throttled
 * last-known location to the DB as the no-realtime fallback. Stops the watch the
 * moment they go offline.
 */
export function VanBroadcaster() {
  const { online, hasProfile, vendorId } = useVendorShift();
  const channelName = online && hasProfile && vendorId ? channels.vanLocation(vendorId) : null;
  const { publish } = useChannel(channelName);
  const lastPersist = useRef(0);

  useEffect(() => {
    if (!channelName) return;
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const loc = { lng: pos.coords.longitude, lat: pos.coords.latitude };
        void publish('move', loc);

        const now = Date.now();
        if (now - lastPersist.current > PERSIST_INTERVAL_MS) {
          lastPersist.current = now;
          void fetch('/api/vendor/location', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(loc),
          }).catch(() => {});
        }
      },
      () => {
        /* permission denied / unavailable — silently stop broadcasting */
      },
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 },
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [channelName, publish]);

  return null;
}
