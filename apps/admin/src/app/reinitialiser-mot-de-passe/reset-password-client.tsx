'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ResetPasswordForm } from '../../components/reset-password-form';

export function ResetPasswordClient() {
  const token = useSearchParams().get('jeton');

  if (!token) {
    return (
      <p className="text-base text-brand-orange-dark">
        Lien invalide. Demandez un nouveau lien depuis la page « mot de passe
        oublié ».
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <ResetPasswordForm token={token} />
      <Link href="/login" className="inline-block text-sm font-semibold underline">
        Retour à la connexion
      </Link>
    </div>
  );
}
