import { cn } from '../utils/cn';

export interface MeltingScoopBarProps {
  /** 0–100. Values outside the range are clamped. */
  value: number;
  label?: string;
  /** Show the numeric percentage next to the label. */
  showPercent?: boolean;
  className?: string;
}

/**
 * The "Melting Scoop" progress bar (DESIGN.md signature component): a mint fill
 * expands across a vanilla track toward a cherry at the finish line. Used for
 * route completion and vendor shift goals.
 */
export function MeltingScoopBar({
  value,
  label,
  showPercent = true,
  className,
}: MeltingScoopBarProps) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  const reached = pct >= 100;

  return (
    <div className={cn('w-full', className)}>
      {(label || showPercent) && (
        <div className="mb-1.5 flex items-center justify-between text-label-md">
          {label && <span className="text-on-surface-variant">{label}</span>}
          {showPercent && <span className="font-heading text-on-surface">{pct}%</span>}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? 'Progress'}
        className="relative h-3 w-full rounded-full bg-surface-container-high"
      >
        <div
          className="h-full rounded-full bg-secondary transition-[width] duration-500 ease-out motion-reduce:transition-none"
          style={{ width: `${pct}%` }}
        />
        {/* Cherry on top at the finish line. */}
        <span
          className={cn(
            'absolute -top-1 right-0 h-5 w-5 -translate-y-px rounded-full border-2 border-surface transition-colors',
            reached ? 'bg-cherry' : 'bg-surface-container-highest',
          )}
          aria-hidden
        />
      </div>
    </div>
  );
}
