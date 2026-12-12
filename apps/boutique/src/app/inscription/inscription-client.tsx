'use client';

import type { HumanFields } from '../../components/human-check';
import { useState } from 'react';
import Link from 'next/link';
import { RegisterForm, type RegisterValues } from '../../components/compte/RegisterForm';
import { VerifyCodeForm } from '../../components/compte/VerifyCodeForm';
import { register, resendCode, verifyEmail } from '../../lib/compte/account-api';

export interface InscriptionClientProps {
  initialEmail: string;
}

// Le paramètre `email` est lu côté serveur (page.tsx), pas par
// useSearchParams() : sous CSP stricte (étape 4.8), useSearchParams() force
// un <Suspense> dont la reprise côté client dupliquait le formulaire au lieu
// de le remplacer (constaté avec Playwright, jamais en navigation réelle).
export function InscriptionClient({ initialEmail }: InscriptionClientProps) {
  const [step, setStep] = useState<'formulaire' | 'code' | 'fait'>('formulaire');
  const [email, setEmail] = useState('');

  async function handleRegister(values: RegisterValues, human?: HumanFields) {
    const result = await register({ ...values, ...human });
    if (!result.ok) {
      return { ok: false as const, message: result.message };
    }
    setEmail(values.email);
    setStep('code');
    return { ok: true as const };
  }

  async function handleVerify(code: string) {
    const result = await verifyEmail(email, code);
    if (!result.ok) {
      return { ok: false as const, message: result.message };
    }
    setStep('fait');
    return { ok: true as const };
  }

  if (step === 'fait') {
    return (
      <div className="space-y-4 rounded-ui border border-line bg-white p-4">
        <p className="font-semibold text-stock-available">
          Compte confirmé. Vous pouvez vous connecter.
        </p>
        <Link
          href="/connexion"
          className="inline-flex min-h-12 w-full items-center justify-center rounded-ui bg-brand-navy px-4 text-base font-semibold text-white"
        >
          Se connecter
        </Link>
      </div>
    );
  }

  if (step === 'code') {
    return (
      <VerifyCodeForm
        email={email}
        onSubmit={handleVerify}
        onResend={async () => {
          await resendCode(email);
        }}
      />
    );
  }

  return (
    <RegisterForm onSubmit={handleRegister} initialEmail={initialEmail} />
  );
}
