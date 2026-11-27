import { buttonVariants } from '@la-sirene/ui/button';
import { Card } from '@la-sirene/ui/card';
import type { Metadata } from 'next';
import Link from 'next/link';
import { PasswordForm } from '../../../../components/password-form';

export const metadata: Metadata = { title: 'Mot de passe' };

export default function PasswordPage() {
  return (
    <div className="space-y-4">
      <Link
        href="/tableau-de-bord"
        className={buttonVariants({ variant: 'ghost' })}
      >
        ← Tableau de bord
      </Link>
      <Card className="space-y-4">
        <h1 className="text-title font-semibold">Changer le mot de passe</h1>
        <PasswordForm />
      </Card>
    </div>
  );
}
