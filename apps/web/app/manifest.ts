import type { MetadataRoute } from 'next';

/**
 * t55 — PWA manifest. Served at /manifest.webmanifest and auto-linked by Next.
 * Sundae Modernism: cream surface, strawberry theme. `start_url` is the customer
 * map (the app's home); `display: standalone` makes it feel native once installed.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'ScoopRoute',
    short_name: 'ScoopRoute',
    description: 'Drop a pin, watch a van approach. On-demand ice cream, on your street.',
    start_url: '/map',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#fff8f5',
    theme_color: '#fff8f5',
    categories: ['food', 'lifestyle', 'shopping'],
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      {
        src: '/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
