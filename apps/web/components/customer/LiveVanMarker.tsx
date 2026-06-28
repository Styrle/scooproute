'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ConeMarker, type LngLat } from '@scooproute/maps';
import { useChannel, channels } from '@scooproute/realtime/react';

export interface LiveVan {
  vendorId: string;
  truckName: string;
  location: LngLat;
}

const ANIM_MS = 1000;
const REALTIME_STALE_MS = 35_000;

/**
 * t36 — renders a van and animates it smoothly toward each new position instead
 * of teleporting. Positions arrive live over the van's Ably channel (t34); if
 * realtime is quiet, the polled `van.location` prop drives movement as a
 * fallback. Easing is easeOutQuad over ~1s.
 */
export function LiveVanMarker({
  van,
  selected,
  onClick,
}: {
  van: LiveVan;
  selected: boolean;
  onClick: () => void;
}) {
  const [pos, setPos] = useState<LngLat>(van.location);
  const posRef = useRef<LngLat>(van.location);
  const rafRef = useRef<number | null>(null);
  const lastRealtime = useRef<number>(0);

  const animateTo = useCallback((target: LngLat) => {
    const from = posRef.current;
    const start = performance.now();
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / ANIM_MS);
      const e = t * (2 - t); // easeOutQuad
      const next = {
        lng: from.lng + (target.lng - from.lng) * e,
        lat: from.lat + (target.lat - from.lat) * e,
      };
      posRef.current = next;
      setPos(next);
      if (t < 1) rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  }, []);

  // Live updates from the van's channel.
  useChannel(channels.vanLocation(van.vendorId), (msg) => {
    const data = msg.data as Partial<LngLat> | undefined;
    if (data && typeof data.lng === 'number' && typeof data.lat === 'number') {
      lastRealtime.current = Date.now();
      animateTo({ lng: data.lng, lat: data.lat });
    }
  });

  // Fallback: poll-driven prop changes move the van only when realtime is quiet.
  useEffect(() => {
    if (Date.now() - lastRealtime.current > REALTIME_STALE_MS) {
      animateTo(van.location);
    }
  }, [van.location, animateTo]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return <ConeMarker position={pos} label={van.truckName} selected={selected} onClick={onClick} />;
}
