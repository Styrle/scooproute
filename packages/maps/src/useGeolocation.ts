'use client';

import { useCallback, useEffect, useState } from 'react';
import type { LngLat } from './providers';

export type GeoStatus = 'idle' | 'locating' | 'granted' | 'denied' | 'unavailable' | 'error';

export interface GeolocationState {
  status: GeoStatus;
  position: LngLat | null;
  accuracy: number | null;
  error: string | null;
}

const INITIAL: GeolocationState = { status: 'idle', position: null, accuracy: null, error: null };

/**
 * Wraps the browser Geolocation API with explicit, graceful states (t13).
 * Reflects an already-denied permission on mount where the Permissions API is
 * available, so the UI can guide the user before they even tap "locate".
 */
export function useGeolocation() {
  const [state, setState] = useState<GeolocationState>(INITIAL);

  useEffect(() => {
    if (typeof navigator === 'undefined') return;
    if (!('geolocation' in navigator)) {
      setState((s) => ({ ...s, status: 'unavailable' }));
      return;
    }
    const perms = navigator.permissions;
    if (!perms?.query) return;
    let cancelled = false;
    perms
      .query({ name: 'geolocation' as PermissionName })
      .then((res) => {
        if (!cancelled && res.state === 'denied') {
          setState((s) => ({ ...s, status: 'denied' }));
        }
      })
      .catch(() => {
        /* Permissions API unsupported — ignore and rely on locate(). */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const locate = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setState({
        status: 'unavailable',
        position: null,
        accuracy: null,
        error: 'Geolocation isn’t available in this browser.',
      });
      return;
    }
    setState((s) => ({ ...s, status: 'locating', error: null }));
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        setState({
          status: 'granted',
          position: { lng: pos.coords.longitude, lat: pos.coords.latitude },
          accuracy: pos.coords.accuracy,
          error: null,
        }),
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setState({
            status: 'denied',
            position: null,
            accuracy: null,
            error: 'Location permission was denied.',
          });
        } else {
          setState({
            status: 'error',
            position: null,
            accuracy: null,
            error:
              err.code === err.TIMEOUT
                ? 'Timed out getting your location.'
                : 'Couldn’t determine your location.',
          });
        }
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 30_000 },
    );
  }, []);

  return { ...state, locate };
}
