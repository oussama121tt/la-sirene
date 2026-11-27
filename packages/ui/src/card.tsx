import type { ComponentProps } from 'react';
import { cn } from './cn';

export function Card({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn('rounded-ui border border-line bg-white p-4', className)}
      {...props}
    />
  );
}
