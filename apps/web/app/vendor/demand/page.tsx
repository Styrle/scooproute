'use client';

import dynamic from 'next/dynamic';

// maplibre-gl needs the browser, so the whole map subtree is client-only.
const DemandMapView = dynamic(() => import('./DemandMapView'), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center bg-surface-container text-body-md text-on-surface-variant">
      Loading demand map…
    </div>
  ),
});

/** t27 — vendor demand heatmap: aggregated demand intensity across the area. */
export default function VendorDemandPage() {
  return (
    <div className="h-full">
      <DemandMapView />
    </div>
  );
}
