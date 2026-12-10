'use client';

import { cn } from '@la-sirene/ui/cn';
import { useState } from 'react';
import { OtpInput } from './OtpInput';

export type VerifyCodeResult = { ok: true } | { ok: false; message: string };

export interface VerifyCodeFormProps {
  email: string;
  onSubmit: (code: string) => Promise<VerifyCodeResult>;
  onResend: () => Promise<void>;
  className?: string;
}

/** Code à 6 chiffres envoyé par e-mail (inscription ou changement d'adresse). */
export function VerifyCodeForm({
  email,
  onSubmit,
  onResend,
  className,
}: VerifyCodeFormProps) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [checking, setChecking] = useState(false);
  const [resent, setResent] = useState(false);

  async function handleComplete(value: string) {
    if (checking) {
      return;
    }
    setError(undefined);
    setChecking(true);
    try {
      const result = await onSubmit(value);
      if (!result.ok) {
        setError(result.message);
        setCode('');
      }
    } finally {
      setChecking(false);
    }
  }

  async function handleResend() {
    setResent(false);
    await onResend();
    setResent(true);
  }

  return (
    <div className={cn('space-y-4', className)}>
      <p className="text-sm text-stock-order">
        Un code de confirmation a été envoyé à {email}. Il est valable 10
        minutes.
      </p>
      <OtpInput
        value={code}
        onChange={setCode}
        onComplete={handleComplete}
        error={error}
        disabled={checking}
      />
      <button
        type="button"
        onClick={() => void handleResend()}
        className="inline-flex min-h-11 items-center font-semibold text-brand-teal underline focus-visible:ring-2 focus-visible:ring-brand-teal"
      >
        Renvoyer le code
      </button>
      <p aria-live="polite" className="min-h-0">
        {resent && (
          <span className="text-sm font-medium text-stock-available">
            Code renvoyé si le délai le permettait.
          </span>
        )}
      </p>
    </div>
  );
}
