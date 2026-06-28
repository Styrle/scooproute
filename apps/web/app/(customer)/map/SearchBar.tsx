'use client';

import { useEffect, useRef, useState } from 'react';
import { geocode, type GeocodeResult } from '@scooproute/maps';

export function SearchBar({ onSelect }: { onSelect: (result: GeocodeResult) => void }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const skipNext = useRef(false);

  useEffect(() => {
    if (skipNext.current) {
      skipNext.current = false;
      return;
    }
    const q = query.trim();
    if (q.length < 3) {
      setResults([]);
      setOpen(false);
      return;
    }
    const controller = new AbortController();
    const id = setTimeout(async () => {
      setLoading(true);
      try {
        const found = await geocode(q, { signal: controller.signal });
        setResults(found);
        setOpen(true);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 350);
    return () => {
      clearTimeout(id);
      controller.abort();
    };
  }, [query]);

  return (
    <div className="pointer-events-auto relative">
      <div className="flex items-center gap-2 rounded-full bg-surface/95 px-4 shadow-ambient backdrop-blur focus-within:ring-2 focus-within:ring-secondary">
        <svg className="h-5 w-5 shrink-0 text-on-surface-variant" viewBox="0 0 24 24" fill="none">
          <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
          <path d="m20 20-3-3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => results.length > 0 && setOpen(true)}
          placeholder="Where's the scoop?"
          aria-label="Search for an address"
          className="h-12 w-full bg-transparent text-body-md text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none"
        />
        {loading && (
          <svg className="h-4 w-4 shrink-0 animate-spin text-on-surface-variant" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" opacity="0.25" />
            <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        )}
      </div>

      {open && results.length > 0 && (
        <ul className="absolute inset-x-0 top-14 overflow-hidden rounded-2xl bg-surface shadow-ambient-lg">
          {results.map((r, i) => (
            <li key={`${r.name}-${i}`}>
              <button
                type="button"
                onClick={() => {
                  skipNext.current = true;
                  setQuery(r.name);
                  setOpen(false);
                  onSelect(r);
                }}
                className="block w-full truncate px-4 py-3 text-left text-body-md text-on-surface hover:bg-surface-container"
              >
                {r.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
