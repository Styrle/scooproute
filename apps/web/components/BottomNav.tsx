'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ComponentType, SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

function MapIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <path d="m9 4-6 2v14l6-2 6 2 6-2V4l-6 2-6-2Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M9 4v14M15 6v14" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}
function HeartIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <path d="M12 20s-7-4.35-7-10a4 4 0 0 1 7-2.65A4 4 0 0 1 19 10c0 5.65-7 10-7 10Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}
function ClockIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
      <path d="M12 7v5l3 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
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

const TABS: { href: string; label: string; Icon: ComponentType<IconProps> }[] = [
  { href: '/map', label: 'Map', Icon: MapIcon },
  { href: '/favourites', label: 'Favourites', Icon: HeartIcon },
  { href: '/history', label: 'History', Icon: ClockIcon },
  { href: '/messages', label: 'Messages', Icon: ChatIcon },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary"
      className="z-30 flex shrink-0 items-stretch justify-around border-t border-outline-variant/60 bg-surface px-2 pb-[env(safe-area-inset-bottom)] shadow-ambient"
    >
      {TABS.map(({ href, label, Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`flex flex-1 flex-col items-center gap-1 py-2 text-label-sm transition-colors ${
              active ? 'text-primary' : 'text-on-surface-variant'
            }`}
          >
            <span
              className={`grid h-9 w-14 place-items-center rounded-full transition-colors ${
                active ? 'bg-primary/10' : 'bg-transparent'
              }`}
            >
              <Icon className="h-6 w-6" />
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
