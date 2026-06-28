import { type HTMLAttributes } from 'react';
import { cn } from '../utils/cn';

/** Color-coded left "sprinkle" strip used to flag stop priority/type (DESIGN.md). */
type CardAccent = 'none' | 'strawberry' | 'mint' | 'cherry';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  accent?: CardAccent;
  /** Lift level: 'flat' (border only), 'raised' (ambient), 'floating' (active/modal). */
  elevation?: 'flat' | 'raised' | 'floating';
}

const accentStrip: Record<CardAccent, string> = {
  none: '',
  strawberry: 'before:bg-strawberry',
  mint: 'before:bg-mint',
  cherry: 'before:bg-cherry',
};

const elevations = {
  flat: 'border border-outline-variant/60',
  raised: 'shadow-ambient',
  floating: 'shadow-ambient-lg',
} as const;

export function Card({
  className,
  accent = 'none',
  elevation = 'raised',
  children,
  ...props
}: CardProps) {
  const hasAccent = accent !== 'none';
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl bg-surface p-md text-on-surface',
        elevations[elevation],
        hasAccent &&
          'before:absolute before:inset-y-0 before:left-0 before:w-1 before:content-[""] pl-[calc(theme(spacing.md)+0.25rem)]',
        hasAccent && accentStrip[accent],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn('font-heading text-headline-md text-on-surface', className)} {...props} />;
}

export function CardDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('mt-1 text-body-md text-on-surface-variant', className)} {...props} />;
}
