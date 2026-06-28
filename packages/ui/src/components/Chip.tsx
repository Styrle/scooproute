'use client';

import { type ButtonHTMLAttributes } from 'react';
import { cn } from '../utils/cn';

export interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  selected?: boolean;
  onSelectedChange?: (selected: boolean) => void;
}

export function Chip({
  className,
  selected = false,
  onSelectedChange,
  onClick,
  children,
  ...props
}: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={(e) => {
        onClick?.(e);
        onSelectedChange?.(!selected);
      }}
      className={cn(
        'inline-flex h-9 items-center rounded-full px-4 text-label-md transition-all duration-150',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        'active:scale-[0.97] motion-reduce:active:scale-100',
        selected
          ? 'bg-primary text-on-primary shadow-ambient-sm'
          : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
