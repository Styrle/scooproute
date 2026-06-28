'use client';

import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '../utils/cn';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Fully rounded pill (the default, per DESIGN.md). Set false for a softer rounded-md. */
  pill?: boolean;
  fullWidth?: boolean;
}

const base =
  'inline-flex select-none items-center justify-center gap-2 font-heading font-semibold ' +
  'transition-[transform,box-shadow,background-color] duration-150 ease-out ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 ' +
  'focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 ' +
  // "Squishy" press: lifts on hover, settles on press.
  'active:scale-[0.97] motion-reduce:active:scale-100 motion-reduce:transition-none';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary shadow-ambient hover:shadow-ambient-lg active:shadow-ambient-sm',
  secondary:
    'bg-secondary-container text-on-secondary-container shadow-ambient-sm hover:shadow-ambient active:shadow-none',
  outline:
    'border border-outline-variant bg-transparent text-on-surface hover:bg-surface-container active:bg-surface-container-high',
  ghost: 'bg-transparent text-on-surface hover:bg-surface-container active:bg-surface-container-high',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-10 px-4 text-label-md',
  md: 'h-12 px-6 text-body-md',
  lg: 'h-14 px-8 text-body-lg',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = 'primary', size = 'md', pill = true, fullWidth = false, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        base,
        variants[variant],
        sizes[size],
        pill ? 'rounded-full' : 'rounded-md',
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    />
  );
});
