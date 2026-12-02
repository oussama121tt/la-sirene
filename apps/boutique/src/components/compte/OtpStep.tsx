'use client';

import { Button } from '@la-sirene/ui/button';
import { cn } from '@la-sirene/ui/cn';
import { useEffect, useState } from 'react';
import { formatCountdown } from '../../lib/compte/countdown';
import { maskPhone } from '../../lib/compte/mask';
import { OtpInput } from './OtpInput';

export type OtpResult = { ok: true } | { ok: false; message: string };

export interface OtpStepProps {
  /** 8 chiffres, sans indicatif. */
  phone8: string;
  onVerify: (code: string) => Promise<OtpResult>;
  onResend: () => Promise<void>;
  onChangePhone: () => void;
  resendAfterSeconds?: number;
  className?: string;
}

/** Deuxième étape : saisie du code, vérification automatique et renvoi. */
export function OtpStep({
  phone8,
  onVerify,
  onResend,
  onChangePhone,
  resendAfterSeconds = 60,
  className,
}: OtpStepProps) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [remaining, setRemaining] = useState(resendAfterSeconds);

  useEffect(() => {
    if (remaining <= 0) {
      return;
    }
    const timer = setInterval(() => {
      setRemaining((value) => (value <= 1 ? 0 : value - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [remaining]);

  async function verify(next: string) {
    setError(null);
    setVerifying(true);
    try {
      const result = await onVerify(next);
      if (!result.ok) {
        setError(result.message);
        setCode('');
      }
    } finally {
      setVerifying(false);
    }
  }

  async function resend() {
    if (resending) {
      return;
    }
    setResending(true);
    setError(null);
    try {
      await onResend();
      setCode('');
      setRemaining(resendAfterSeconds);
    } finally {
      setResending(false);
    }
  }

  return (
    <section
      className={cn(
        'space-y-4 rounded-ui border border-line bg-white p-4',
        className,
      )}
    >
      <div className="space-y-1">
        <h2 className="font-display text-title font-semibold text-brand-navy">
          Code de connexion
        </h2>
        <p className="text-sm text-ink">
          Code envoyé au {maskPhone(phone8)}.
        </p>
        <button
          type="button"
          onClick={onChangePhone}
          className="inline-flex min-h-11 items-center rounded-ui text-sm font-semibold text-brand-teal underline focus-visible:ring-2 focus-visible:ring-brand-teal"
        >
          Modifier le numéro
        </button>
      </div>

      <OtpInput
        value={code}
        onChange={setCode}
        onComplete={(next) => void verify(next)}
        error={error ?? undefined}
        disabled={verifying}
      />

      <div className="flex flex-col items-start gap-2 border-t border-line pt-3">
        {remaining > 0 ? (
          <Button variant="secondary" disabled>
            Renvoyer le code dans {formatCountdown(remaining)}
          </Button>
        ) : (
          <Button
            variant="secondary"
            loading={resending}
            onClick={() => void resend()}
          >
            Renvoyer le code
          </Button>
        )}
        <p className="text-xs text-stock-order">
          Le code est valable quelques minutes.
        </p>
      </div>
    </section>
  );
}
