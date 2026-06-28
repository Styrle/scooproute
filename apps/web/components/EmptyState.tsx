import type { ReactNode } from 'react';

/**
 * t22 — a consistent, friendly empty/error state. Used across the customer
 * surfaces (history, favourites, no-vans) so blank or failed screens feel
 * intentional and on-brand rather than broken.
 */
export function EmptyState({
  emoji = '🍦',
  title,
  description,
  tone = 'neutral',
  action,
}: {
  emoji?: string;
  title: string;
  description?: string;
  tone?: 'neutral' | 'error';
  action?: ReactNode;
}) {
  return (
    <div
      className={`flex flex-col items-center gap-2 rounded-2xl border px-6 py-10 text-center ${
        tone === 'error'
          ? 'border-error/30 bg-error-container/40'
          : 'border-outline-variant/60 bg-surface-container-lowest'
      }`}
    >
      <span aria-hidden className="text-3xl">
        {emoji}
      </span>
      <p className="font-heading text-body-lg font-semibold text-on-surface">{title}</p>
      {description && <p className="max-w-xs text-body-md text-on-surface-variant">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
