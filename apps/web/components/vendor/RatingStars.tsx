const STAR =
  'm12 3 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9 6.8 19l1-5.8L3.6 9.1l5.8-.8L12 3Z';

function Row({ filled }: { filled: boolean }) {
  return (
    <span className={`flex ${filled ? 'text-cherry' : 'text-outline-variant'}`}>
      {[0, 1, 2, 3, 4].map((n) => (
        <svg key={n} viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
          <path d={STAR} fill="currentColor" />
        </svg>
      ))}
    </span>
  );
}

/**
 * t49 — read-only star rating with fractional fill. A cherry row is clipped to
 * the rating's width and overlaid on a grey base row, so 4.3 shows ~86% filled.
 */
export function RatingStars({ rating }: { rating: number }) {
  const pct = Math.max(0, Math.min(100, (rating / 5) * 100));
  return (
    <span
      className="relative inline-flex"
      role="img"
      aria-label={`${rating.toFixed(1)} out of 5 stars`}
    >
      <Row filled={false} />
      <span
        className="absolute inset-0 overflow-hidden"
        style={{ width: `${pct}%` }}
        aria-hidden="true"
      >
        <Row filled />
      </span>
    </span>
  );
}
