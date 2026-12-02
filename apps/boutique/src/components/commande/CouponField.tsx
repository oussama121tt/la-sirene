'use client';

import { Input } from '@la-sirene/ui/input';
import { cn } from '@la-sirene/ui/cn';
import { useId, useState, type FormEvent } from 'react';
import { CheckIcon } from './icons';

export type CouponResult = { ok: true } | { ok: false; message: string };

export interface CouponFieldProps {
  appliedCode?: string | null;
  onApply: (code: string) => Promise<CouponResult>;
  onRemove: () => void;
  className?: string;
}

/** Code promo replié sur mobile, avec normalisation en majuscules. */
export function CouponField({
  appliedCode,
  onApply,
  onRemove,
  className,
}: CouponFieldProps) {
  const fieldId = useId();
  const errorId = useId();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || code.length === 0) {
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await onApply(code);
      if (!result.ok) {
        setError(result.message);
      } else {
        setCode('');
      }
    } finally {
      setPending(false);
    }
  }

  if (appliedCode) {
    return (
      <div className={cn('flex flex-wrap items-center gap-2', className)}>
        <span className="inline-flex min-h-11 items-center gap-2 rounded-ui border border-brand-teal bg-white px-3 text-sm font-semibold text-brand-teal">
          <CheckIcon className="size-4" />
          {appliedCode}
        </span>
        <button
          type="button"
          onClick={onRemove}
          className="min-h-11 min-w-11 rounded-ui px-2 text-sm font-semibold text-brand-orange-dark underline focus-visible:ring-2 focus-visible:ring-brand-teal"
        >
          Retirer le code
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        aria-expanded="false"
        aria-controls={fieldId}
        onClick={() => setOpen(true)}
        className={cn(
          'min-h-11 rounded-ui text-sm font-semibold text-brand-teal underline focus-visible:ring-2 focus-visible:ring-brand-teal',
          className,
        )}
      >
        Vous avez un code promo ?
      </button>
    );
  }

  return (
    <form
      onSubmit={submit}
      className={cn('space-y-2', className)}
    >
      <label
        htmlFor={fieldId}
        className="block text-sm font-semibold text-ink"
      >
        Code promo
      </label>
      <div className="flex items-stretch gap-2">
        <Input
          id={fieldId}
          name="code-promo"
          value={code}
          maxLength={30}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          disabled={pending}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          placeholder="EXEMPLE10"
          onChange={(event) =>
            setCode(
              event.target.value
                .toUpperCase()
                .replace(/\s+/g, '')
                .slice(0, 30),
            )
          }
          className="min-w-0 flex-1"
        />
        <button
          type="submit"
          disabled={pending || code.length === 0}
          className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-ui bg-brand-navy px-4 text-sm font-semibold text-white transition-[transform,opacity] duration-150 ease-brand hover:opacity-90 focus-visible:ring-2 focus-visible:ring-brand-teal disabled:opacity-60 motion-reduce:transition-none"
        >
          {pending ? 'Vérification…' : 'Appliquer'}
        </button>
      </div>
      <p
        id={errorId}
        aria-live="polite"
        className="min-h-4 text-sm font-medium text-brand-orange-dark"
      >
        {error}
      </p>
    </form>
  );
}
