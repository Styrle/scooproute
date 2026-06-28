'use client';

import dynamic from 'next/dynamic';

// The whole map subtree is client-only (maplibre-gl needs the browser).
const MapView = dynamic(() => import('./MapView'), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center bg-surface-container text-body-md text-on-surface-variant">
      Loading map…
    </div>
  ),
});

export default function CustomerMapPage() {
  return <MapView />;
}
