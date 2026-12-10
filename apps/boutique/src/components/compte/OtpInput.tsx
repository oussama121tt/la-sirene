'use client';

import { Input } from '@la-sirene/ui/input';
import { cn } from '@la-sirene/ui/cn';
import { useId } from 'react';
import { isCompleteOtp, normalizeOtp } from '../../lib/compte/otp';

export interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  onComplete: (code: string) => void;
  label?: string;
  error?: string;
  disabled?: boolean;
  className?: string;
}

/** Un seul champ à six chiffres, plus lisible qu'une rangée de cases. */
export function OtpInput({
  value,
  onChange,
  onComplete,
  label = 'Code reçu par e-mail',
  error,
  disabled = false,
  className,
}: OtpInputProps) {
  const inputId = useId();
  const errorId = useId();

  function handleChange(next: string) {
    const code = normalizeOtp(next);
    onChange(code);
    if (isCompleteOtp(code)) {
      onComplete(code);
    }
  }

  return (
    <div className={cn('space-y-2', className)}>
      <label htmlFor={inputId} className="block text-sm font-semibold text-ink">
        {label}
      </label>
      <Input
        id={inputId}
        name="otp"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={6}
        value={value}
        disabled={disabled}
        aria-label={label}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => handleChange(event.target.value)}
        className="min-h-13 text-center font-display text-2xl font-semibold tracking-[0.5em] tabular-nums"
      />
      <div aria-hidden="true" className="flex justify-center gap-3">
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <span
            key={index}
            className={cn(
              'size-2 rounded-full transition-colors duration-150 ease-brand motion-reduce:transition-none',
              index < value.length ? 'bg-brand-teal' : 'bg-line',
            )}
          />
        ))}
      </div>
      <p id={errorId} aria-live="polite" className="min-h-0">
        {error && (
          <span className="text-sm font-medium text-brand-orange-dark">
            {error}
          </span>
        )}
      </p>
    </div>
  );
}
