import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from './cn';

export const buttonVariants = cva(
  // 44 px minimum de zone touchable. Seuls transform et opacity sont animés.
  'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-ui wrap-normal px-4 py-2 text-base font-semibold transition-[transform,opacity] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60',
  {
    variants: {
      variant: {
        primary: 'bg-brand-navy text-white hover:opacity-90',
        // Orange foncé : contraste suffisant avec le texte blanc.
        promo: 'bg-brand-orange-dark text-white hover:opacity-90',
        secondary:
          'border border-brand-navy bg-white text-brand-navy hover:opacity-80',
        ghost: 'text-brand-navy hover:opacity-70',
        // Actions destructives : contraste 5,2:1 sur blanc.
        destructive: 'text-brand-orange-dark hover:opacity-70',
        destructiveSolid: 'bg-brand-orange-dark text-white hover:opacity-90',
      },
      size: {
        md: '',
        lg: 'min-h-12 px-6 text-lg',
      },
      fullWidth: {
        true: 'w-full',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export type ButtonProps = ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    loading?: boolean;
  };

export function Button({
  variant,
  size,
  fullWidth,
  loading = false,
  disabled,
  className,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size, fullWidth }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
        />
      )}
      {children}
    </button>
  );
}
