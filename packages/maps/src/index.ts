export { ScoopMap } from './ScoopMap';
export type { ScoopMapProps } from './ScoopMap';
export { getMapStyle, hasTileProvider, DEFAULT_CENTER, DEFAULT_ZOOM, type LngLat } from './providers';

export { geocode } from './geocoding';
export type { GeocodeResult } from './geocoding';
export { useGeolocation } from './useGeolocation';
export type { GeoStatus, GeolocationState } from './useGeolocation';

export { ConeMarker } from './markers/ConeMarker';
export type { ConeMarkerProps } from './markers/ConeMarker';
export { UserLocationMarker } from './markers/UserLocationMarker';
export { DemandZoneMarker } from './markers/DemandZoneMarker';
export type { DemandZoneMarkerProps } from './markers/DemandZoneMarker';

// Re-exported so the app composes maps without importing react-map-gl directly.
export { Marker, Popup, Source, Layer } from 'react-map-gl/maplibre';
export type { MapRef, LayerProps } from 'react-map-gl/maplibre';
