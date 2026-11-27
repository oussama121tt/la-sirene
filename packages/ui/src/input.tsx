import type { ComponentProps } from 'react';
import { cn } from './cn';

/** 16 px minimum (évite le zoom automatique sur iPhone), 44 px de haut. */
export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'min-h-11 w-full rounded-ui border border-ink/60 bg-white px-3 text-base text-ink aria-invalid:border-brand-orange-dark disabled:opacity-60',
        className,
      )}
      {...props}
    />
  );
}
