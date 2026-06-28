'use client';

import { useEffect } from 'react';
import { useVendorShift } from './ShiftContext';

/** Ping cadence — comfortably inside the cleanup job's stale window. */
const HEARTBEAT_INTERVAL_MS = 30_000;

/**
 * t41 — presence heartbeat. While the vendor is online, pings
 * /api/vendor/heartbeat on an interval (and once immediately) to keep
 * `last_seen_at` fresh. Unlike the GPS-driven location persist (t34), this fires
 * even with no position fix, so an online-but-not-broadcasting vendor isn't
 * swept by the stale-cleanup job. Renders nothing; stops the moment they go
 * offline.
 */
export function PresenceHeartbeat() {
  const { online, hasProfile } = useVendorShift();
  const active = online && hasProfile;

  useEffect(() => {
    if (!active) return;

    const beat = () => {
      void fetch('/api/vendor/heartbeat', { method: 'POST' }).catch(() => {});
    };

    beat();
    const id = setInterval(beat, HEARTBEAT_INTERVAL_MS);
    return () => clearInterval(id);
  }, [active]);

  return null;
}
