'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ResetPasswordForm } from '../../components/compte/ResetPasswordForm';
import { resetPassword } from '../../lib/compte/account-api';

export interface ResetPasswordClientProps {
  token: string | null;
}

// Le jeton est lu côté serveur (page.tsx), pas par useSearchParams() : sous
// CSP stricte (étape 4.8), useSearchParams() force un <Suspense> dont la
// reprise côté client dupliquait le formulaire au lieu de le remplacer
// (constaté avec Playwright sur /inscription, jamais en navigation réelle).
export function ResetPasswordClient({ token }: ResetPasswordClientProps) {
  const router = useRouter();
  const [done, setDone] = useState(false);

  if (!token) {
    return (
      <p className="text-sm text-brand-orange-dark">
        Lien invalide. Demandez un nouveau lien depuis la page « mot de passe
        oublié ».
      </p>
    );
  }

  if (done) {
    return (
      <p className="text-sm font-medium text-stock-available">
        Mot de passe changé. Vous pouvez vous connecter.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <ResetPasswordForm
        onSubmit={async (password, confirmPassword) => {
          const result = await resetPassword(token, password, confirmPassword);
          if (!result.ok) {
            return { ok: false as const, message: result.message };
          }
          setDone(true);
          setTimeout(() => router.replace('/connexion'), 1500);
          return { ok: true as const };
        }}
      />
      <Link
        href="/connexion"
        className="inline-block text-sm font-semibold text-brand-teal underline"
      >
        Retour à la connexion
      </Link>
    </div>
  );
}
