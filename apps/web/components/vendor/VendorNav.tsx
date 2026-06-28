'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ComponentType, SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

function GridIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <rect x="3" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}
function PinIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <path
        d="M12 21s7-6.3 7-11a7 7 0 1 0-14 0c0 4.7 7 11 7 11Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="10" r="2.5" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}
function ListIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <path d="M8 6h13M8 12h13M8 18h13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <circle cx="3.5" cy="6" r="1.5" fill="currentColor" />
      <circle cx="3.5" cy="12" r="1.5" fill="currentColor" />
      <circle cx="3.5" cy="18" r="1.5" fill="currentColor" />
    </svg>
  );
}
function TruckIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <path d="M3 7h11v8H3zM14 10h4l3 3v2h-7z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="7" cy="18" r="1.8" stroke="currentColor" strokeWidth="2" />
      <circle cx="17" cy="18" r="1.8" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}
function ChatIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <path d="M21 12a8 8 0 0 1-11.5 7.2L4 21l1.8-5.5A8 8 0 1 1 21 12Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}
function CoinIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
      <path d="M12 7v10M9.5 9.2A2.2 2.2 0 0 1 14 9.5M14.5 14.8A2.2 2.2 0 0 1 10 14.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
function ChartIcon2(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <path d="M4 20V4M4 20h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <rect x="8" y="11" width="3" height="6" rx="1" stroke="currentColor" strokeWidth="2" />
      <rect x="14" y="7" width="3" height="10" rx="1" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export interface VendorNavItem {
  href: string;
  label: string;
  /** Marked as a Phase 2 placeholder rather than a finished screen. */
  soon?: boolean;
}

const ICONS: Record<string, ComponentType<IconProps>> = {
  '/vendor/dashboard': GridIcon,
  '/vendor/demand': PinIcon,
  '/vendor/earnings': CoinIcon,
  '/vendor/sales': ChartIcon2,
  '/vendor/menu': ListIcon,
  '/vendor/messages': ChatIcon,
  '/vendor/profile': TruckIcon,
};

export const VENDOR_NAV: VendorNavItem[] = [
  { href: '/vendor/dashboard', label: 'Dashboard' },
  { href: '/vendor/demand', label: 'Demand' },
  { href: '/vendor/earnings', label: 'Earnings' },
  { href: '/vendor/sales', label: 'Sales' },
  { href: '/vendor/menu', label: 'Menu' },
  { href: '/vendor/messages', label: 'Messages' },
  { href: '/vendor/profile', label: 'Profile' },
];

export function VendorNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1" aria-label="Vendor">
      {VENDOR_NAV.map(({ href, label, soon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        const Icon = ICONS[href] ?? GridIcon;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            onClick={onNavigate}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-body-md transition-colors ${
              active
                ? 'bg-primary/10 font-semibold text-primary'
                : 'text-on-surface-variant hover:bg-surface-container'
            }`}
          >
            <Icon className="h-5 w-5 shrink-0" />
            <span className="flex-1">{label}</span>
            {soon && (
              <span className="rounded-full bg-surface-container px-2 py-0.5 text-label-sm text-on-surface-variant">
                soon
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
