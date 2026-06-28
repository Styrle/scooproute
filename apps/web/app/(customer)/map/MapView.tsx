'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ScoopMap,
  UserLocationMarker,
  DemandZoneMarker,
  Marker,
  Popup,
  useGeolocation,
  type LngLat,
  type MapRef,
} from '@scooproute/maps';
import { Button, Card } from '@scooproute/ui';
import { LiveVanMarker, type LiveVan } from '@/components/customer/LiveVanMarker';
import { ApproachingBanner } from '@/components/customer/ApproachingBanner';
import { PayPrompt } from '@/components/customer/PayPrompt';
import { RequestSheet } from './RequestSheet';
import { SearchBar } from './SearchBar';

interface PlacedRequest {
  id: string;
  location: LngLat;
}

interface DemandZone {
  id: string;
  center: LngLat;
  count: number;
}

export default function MapView() {
  const mapRef = useRef<MapRef>(null);
  const geo = useGeolocation();

  const [selectedVan, setSelectedVan] = useState<LiveVan | null>(null);
  const [vans, setVans] = useState<LiveVan[]>([]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [placed, setPlaced] = useState<PlacedRequest | null>(null);
  const [zones, setZones] = useState<DemandZone[]>([]);
  const [approachingActive, setApproachingActive] = useState(false);
  const [favFlavours, setFavFlavours] = useState<string[]>([]);
  const [favVendorIds, setFavVendorIds] = useState<Set<string>>(new Set());
  const favVendorIdsRef = useRef<Set<string>>(favVendorIds);
  favVendorIdsRef.current = favVendorIds;
  const zoneTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // t21 — load the customer's favourites: flavours pre-select in the request
  // sheet, and saved vans drive the popup's save/saved toggle.
  useEffect(() => {
    let cancelled = false;
    fetch('/api/favourites')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled || !d) return;
        setFavFlavours(d.flavours ?? []);
        setFavVendorIds(new Set((d.vendors ?? []).map((v: { id: string }) => v.id)));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleFavVan = useCallback(async (vendorId: string) => {
    const has = favVendorIdsRef.current.has(vendorId);
    setFavVendorIds((prev) => {
      const next = new Set(prev);
      if (has) next.delete(vendorId);
      else next.add(vendorId);
      return next;
    });
    try {
      await fetch('/api/favourites', {
        method: has ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'vendor', value: vendorId }),
      });
    } catch {
      // rollback on failure
      setFavVendorIds((prev) => {
        const next = new Set(prev);
        if (has) next.add(vendorId);
        else next.delete(vendorId);
        return next;
      });
    }
  }, []);

  // t34 — load online vans, then re-poll so new/dropped vans are discovered.
  // Live movement of each van comes over its own channel (t36).
  useEffect(() => {
    let cancelled = false;
    const loadVans = async () => {
      try {
        const res = await fetch('/api/vans');
        if (!res.ok) return;
        const data = (await res.json()) as { vans?: LiveVan[] };
        if (!cancelled) setVans(data.vans ?? []);
      } catch {
        /* keep last good set */
      }
    };
    void loadVans();
    const id = setInterval(loadVans, 30_000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  // t18 — pull aggregated demand zones, scoped to the current viewport when
  // the map can report its bounds. Failures are swallowed: the overlay is
  // ambient and must never break the map.
  const loadZones = useCallback(async () => {
    const params = new URLSearchParams({ min: '2' });
    const bounds = mapRef.current?.getBounds();
    if (bounds) {
      params.set(
        'bbox',
        [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()].join(','),
      );
    }
    try {
      const res = await fetch(`/api/demand-zones?${params.toString()}`);
      if (!res.ok) return;
      const data = (await res.json()) as { zones?: DemandZone[] };
      setZones(data.zones ?? []);
    } catch {
      /* ignore — keep the last good set */
    }
  }, []);

  // Debounce viewport-driven refetches so panning doesn't spam the endpoint.
  const handleMoveEnd = useCallback(() => {
    if (zoneTimer.current) clearTimeout(zoneTimer.current);
    zoneTimer.current = setTimeout(() => void loadZones(), 400);
  }, [loadZones]);

  // Initial load (before the first move) so zones show on open.
  useEffect(() => {
    void loadZones();
    return () => {
      if (zoneTimer.current) clearTimeout(zoneTimer.current);
    };
  }, [loadZones]);

  // Recenter on the user once we have a fix.
  useEffect(() => {
    if (geo.status === 'granted' && geo.position) {
      mapRef.current?.flyTo({
        center: [geo.position.lng, geo.position.lat],
        zoom: 15,
        duration: 1200,
      });
    }
  }, [geo.status, geo.position]);

  // Restore an existing live request on load (ignored if the DB isn't reachable).
  useEffect(() => {
    let cancelled = false;
    fetch('/api/requests')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const first = data?.requests?.[0];
        if (!cancelled && first) setPlaced({ id: first.id, location: first.location });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit({ quantity, flavours }: { quantity: number; flavours: string[] }) {
    const center = mapRef.current?.getCenter();
    if (!center) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          location: { lng: center.lng, lat: center.lat },
          quantity,
          flavours,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? `Request failed (${res.status})`);
      }
      const data = await res.json();
      setPlaced({ id: data.request.id, location: { lng: center.lng, lat: center.lat } });
      setSheetOpen(false);
      void loadZones();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not place request.');
    } finally {
      setSubmitting(false);
    }
  }

  const showGeoBanner =
    geo.status === 'denied' || geo.status === 'unavailable' || geo.status === 'error';

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div className="absolute inset-0">
        <ScoopMap mapRef={mapRef} showNavigation={false} onMoveEnd={handleMoveEnd}>
          {/* Demand zones sit beneath vans/user as ambient social proof (t18). */}
          {zones.map((zone) => (
            <DemandZoneMarker key={zone.id} position={zone.center} count={zone.count} />
          ))}

          {geo.position && <UserLocationMarker position={geo.position} />}

          {vans.map((van) => (
            <LiveVanMarker
              key={van.vendorId}
              van={van}
              selected={selectedVan?.vendorId === van.vendorId}
              onClick={() => setSelectedVan(van)}
            />
          ))}

          {placed && (
            <Marker longitude={placed.location.lng} latitude={placed.location.lat} anchor="bottom">
              <span aria-label="Your request" className="block drop-shadow">
                <svg width="28" height="38" viewBox="0 0 28 38" fill="none">
                  <path
                    d="M14 37C14 37 25 23.5 25 13.5A11 11 0 1 0 3 13.5C3 23.5 14 37 14 37Z"
                    fill="#a03b56"
                    stroke="#fff8f5"
                    strokeWidth="2"
                  />
                  <circle cx="14" cy="13" r="4.5" fill="#fff8f5" />
                </svg>
              </span>
            </Marker>
          )}

          {selectedVan && (
            <Popup
              longitude={selectedVan.location.lng}
              latitude={selectedVan.location.lat}
              anchor="bottom"
              offset={30}
              closeOnClick
              closeButton={false}
              onClose={() => setSelectedVan(null)}
            >
              <div className="px-1 py-0.5">
                <p className="font-heading text-label-md text-on-surface">{selectedVan.truckName}</p>
                <p className="text-label-sm text-on-surface-variant">
                  Tap “Request a Scoop” to call it over
                </p>
                <button
                  type="button"
                  onClick={() => void toggleFavVan(selectedVan.vendorId)}
                  className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-label-sm font-semibold transition-colors ${
                    favVendorIds.has(selectedVan.vendorId)
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
                  }`}
                  aria-pressed={favVendorIds.has(selectedVan.vendorId)}
                >
                  <span aria-hidden>{favVendorIds.has(selectedVan.vendorId) ? '♥' : '♡'}</span>
                  {favVendorIds.has(selectedVan.vendorId) ? 'Saved' : 'Save'}
                </button>
              </div>
            </Popup>
          )}
        </ScoopMap>
      </div>

      {!sheetOpen && (
        <div className="absolute inset-x-0 top-0 z-30 p-margin-mobile">
          <SearchBar
            onSelect={(r) =>
              mapRef.current?.flyTo({
                center: [r.center.lng, r.center.lat],
                zoom: 14,
                duration: 1200,
              })
            }
          />
        </div>
      )}

      {showGeoBanner && !sheetOpen && (
        <div className="absolute inset-x-0 top-20 px-margin-mobile">
          <Card elevation="floating" accent="strawberry" className="text-body-md text-on-surface">
            {geo.status === 'denied' &&
              'Location is blocked. Enable it in your browser’s site settings to see vans near you.'}
            {geo.status === 'unavailable' &&
              'Location isn’t available on this device or connection.'}
            {geo.status === 'error' && (geo.error ?? 'Couldn’t get your location.')}
          </Card>
        </div>
      )}

      {placed && !sheetOpen && !approachingActive && (
        <div className="absolute inset-x-0 top-20 px-margin-mobile">
          <Card elevation="floating" accent="mint" className="text-body-md text-on-surface">
            Request placed — vans nearby can see your pin.
          </Card>
        </div>
      )}

      {/* t35 — "heading your way" + live ETA, driven by the personal channel. */}
      {!sheetOpen && (
        <ApproachingBanner
          customerLocation={geo.position ?? null}
          onActiveChange={setApproachingActive}
        />
      )}

      {/* t22 — gentle "no vans" hint, only when nothing else is on screen. */}
      {!sheetOpen &&
        !approachingActive &&
        !placed &&
        !showGeoBanner &&
        geo.status === 'granted' &&
        vans.length === 0 && (
          <div className="absolute inset-x-0 top-20 px-margin-mobile">
            <Card elevation="floating" className="text-body-md text-on-surface-variant">
              No vans nearby right now — drop a pin and one may head your way. 🍦
            </Card>
          </div>
        )}

      {/* Centre pin: the point under it is where the request lands. */}
      {sheetOpen && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-full">
          <svg width="32" height="42" viewBox="0 0 32 42" fill="none" className="drop-shadow">
            <path
              d="M16 41C16 41 28 26 28 15A12 12 0 1 0 4 15C4 26 16 41 16 41Z"
              fill="#a03b56"
              stroke="#fff8f5"
              strokeWidth="2"
            />
            <circle cx="16" cy="15" r="5" fill="#fff8f5" />
          </svg>
        </div>
      )}

      {/* t43/t44 — pay for a scoop once a van has accepted it. */}
      {!sheetOpen && <PayPrompt />}

      {!sheetOpen && (
        <button
          type="button"
          onClick={geo.locate}
          aria-label="Find my location"
          className="absolute bottom-28 right-5 grid h-12 w-12 place-items-center rounded-full bg-surface text-on-surface shadow-ambient-lg transition-transform active:scale-95"
        >
          {geo.status === 'locating' ? (
            <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" opacity="0.25" />
              <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          ) : (
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="4" fill="currentColor" />
              <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="2" />
              <path d="M12 1v3M12 20v3M23 12h-3M4 12H1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          )}
        </button>
      )}

      {!sheetOpen && (
        <div className="absolute inset-x-0 bottom-0 p-margin-mobile">
          <Button size="lg" fullWidth onClick={() => setSheetOpen(true)}>
            {placed ? 'Request another scoop' : 'Request a Scoop'}
          </Button>
        </div>
      )}

      <RequestSheet
        open={sheetOpen}
        submitting={submitting}
        error={submitError}
        initialFlavours={favFlavours}
        onClose={() => {
          setSheetOpen(false);
          setSubmitError(null);
        }}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
