import type { Metadata, Viewport } from 'next';
import { Quicksand, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';

// Headlines — rounded terminals echo the "scoop" shape language.
const quicksand = Quicksand({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-quicksand',
  display: 'swap',
});

// Body / data — legible in bright outdoor sunlight.
const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'ScoopRoute',
  description: 'Drop a pin, watch a van approach. On-demand ice cream, on your street.',
  applicationName: 'ScoopRoute',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'ScoopRoute' },
  icons: {
    icon: [
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#fff8f5',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${quicksand.variable} ${jakarta.variable}`}>
      <body className="min-h-dvh bg-background font-sans text-body-md text-on-background antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
