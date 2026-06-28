'use client';

import { useEffect, useRef, useState } from 'react';
import { Card } from '@scooproute/ui';
import { useChannel, channels } from '@scooproute/realtime/react';
import type { LngLat } from '@scooproute/maps';

/** Assumed van speed through streets, m/s (~20 km/h). Tunable per city later. */
const VAN_SPEED_MPS = 5.5;
/** Within this radius we call it "arriving" rather than showing minutes. */
const ARRIVING_METERS = 150;

/** Great-circle distance in metres between two points. */
function haversineMeters(a: LngLat, b: LngLat): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

interface Approaching {
  vendorId: string;
  truckName: string;
}

/**
 * t35 — "heading to your neighbourhood" banner with a live ETA.
 *
 * Subscribes to the customer's personal channel; when a vendor accepts their
 * area (t30/t38 'accepted') the banner appears and starts tracking that van's
 * live position (its t34 channel, seeded from /api/vans). ETA is straight-line
 * distance ÷ an assumed street speed, refreshed as the van moves. An 'arrived'
 * event (t40) flips it to an arrival message. Dismissable; silent without
 * realtime.
 */
export function ApproachingBanner({
  customerLocation,
  onActiveChange,
}: {
  customerLocation: LngLat | null;
  onActiveChange?: (active: boolean) => void;
}) {
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [approaching, setApproaching] = useState<Approaching | null>(null);
  const [arrived, setArrived] = useState<Approaching | null>(null);
  const [vanPos, setVanPos] = useState<LngLat | null>(null);
  const dismissed = useRef<Set<string>>(new Set());

  // Resolve our own id for the personal channel.
  useEffect(() => {
    let cancelled = false;
    fetch('/api/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled) setCustomerId(d?.userId ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const active = !!approaching || !!arrived;
  useEffect(() => {
    onActiveChange?.(active);
  }, [active, onActiveChange]);

  // Personal channel: accepted / arrived events.
  useChannel(customerId ? channels.customer(customerId) : null, (msg) => {
    const data = msg.data as Approaching | undefined;
    if (!data) return;
    if (dismissed.current.has(data.vendorId)) return;
    if (msg.name === 'accepted') {
      setArrived(null);
      setApproaching(data);
      // Seed the van position so an ETA can show before the first live tick.
      void fetch('/api/vans')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          const van = (d?.vans ?? []).find(
            (v: { vendorId: string; location: LngLat }) => v.vendorId === data.vendorId,
          );
          if (van) setVanPos(van.location);
        })
        .catch(() => {});
    } else if (msg.name === 'arrived') {
      setApproaching(null);
      setArrived(data);
      setVanPos(null);
    }
  });

  // Van location channel for the approaching van.
  useChannel(approaching ? channels.vanLocation(approaching.vendorId) : null, (msg) => {
    const d = msg.data as Partial<LngLat> | undefined;
    if (d && typeof d.lng === 'number' && typeof d.lat === 'number') {
      setVanPos({ lng: d.lng, lat: d.lat });
    }
  });

  if (arrived) {
    return (
      <div className="absolute inset-x-0 top-20 z-40 px-margin-mobile">
        <Card elevation="floating" accent="cherry" className="text-body-md text-on-surface">
          <div className="flex items-start justify-between gap-3">
            <p>
              🍦 <span className="font-semibold">{arrived.truckName}</span> has arrived — head over
              to grab your scoop!
            </p>
            <DismissButton
              onClick={() => {
                dismissed.current.add(arrived.vendorId);
                setArrived(null);
              }}
            />
          </div>
        </Card>
      </div>
    );
  }

  if (!approaching) return null;

  const meters =
    vanPos && customerLocation ? haversineMeters(vanPos, customerLocation) : null;
  let etaText: string;
  if (meters == null) {
    etaText = 'on its way';
  } else if (meters <= ARRIVING_METERS) {
    etaText = 'arriving now';
  } else {
    const mins = Math.max(1, Math.ceil(meters / VAN_SPEED_MPS / 60));
    etaText = `~${mins} min away`;
  }

  return (
    <div className="absolute inset-x-0 top-20 z-40 px-margin-mobile">
      <Card elevation="floating" accent="mint" className="text-body-md text-on-surface">
        <div className="flex items-start justify-between gap-3">
          <p>
            🚐 <span className="font-semibold">{approaching.truckName}</span> is heading to your
            neighbourhood — <span className="font-semibold">{etaText}</span>.
          </p>
          <DismissButton
            onClick={() => {
              dismissed.current.add(approaching.vendorId);
              setApproaching(null);
              setVanPos(null);
            }}
          />
        </div>
      </Card>
    </div>
  );
}

function DismissButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Dismiss"
      className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-on-surface-variant hover:bg-surface-container"
    >
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none">
        <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </button>
  );
}
