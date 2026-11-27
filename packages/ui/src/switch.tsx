import type { ComponentProps } from 'react';
import { cn } from './cn';

type Props = Omit<ComponentProps<'button'>, 'onChange' | 'type' | 'role'> & {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
};

/** Interrupteur, avec une zone touchable de 44 px. */
export function Switch({
  checked,
  onCheckedChange,
  className,
  ...props
}: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'inline-flex h-11 w-14 shrink-0 items-center justify-center rounded-ui disabled:opacity-60',
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className={cn(
          'relative h-7 w-12 rounded-full',
          checked ? 'bg-brand-navy' : 'bg-stock-order/50',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform',
            checked && 'translate-x-5',
          )}
        />
      </span>
    </button>
  );
}
