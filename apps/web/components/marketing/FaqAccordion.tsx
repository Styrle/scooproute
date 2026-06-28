'use client';

import { useState } from 'react';

export interface FaqItem {
  q: string;
  a: string;
}

/** Accordion for the pricing FAQ (one open at a time). */
export function FaqAccordion({ items }: { items: FaqItem[] }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <ul className="mx-auto flex w-full max-w-2xl flex-col gap-3">
      {items.map((item, i) => {
        const isOpen = open === i;
        return (
          <li key={item.q} className="overflow-hidden rounded-2xl bg-surface-container-lowest shadow-ambient">
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpen(isOpen ? null : i)}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
            >
              <span className="font-heading text-body-md font-semibold text-on-surface">{item.q}</span>
              <svg
                viewBox="0 0 24 24"
                className={`h-5 w-5 shrink-0 text-on-surface-variant transition-transform ${isOpen ? 'rotate-180' : ''}`}
                fill="none"
              >
                <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            {isOpen && (
              <p className="px-5 pb-4 text-body-md text-on-surface-variant">{item.a}</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
