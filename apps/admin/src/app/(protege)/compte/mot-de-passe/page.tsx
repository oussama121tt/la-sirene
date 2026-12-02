import { Card } from '@la-sirene/ui/card';
import type { Metadata } from 'next';
import { BackLink } from '../../../../components/back-link';
import { PasswordForm } from '../../../../components/password-form';

export const metadata: Metadata = { title: 'Mot de passe' };

export default function PasswordPage() {
  return (
    <div className="space-y-4">
      <BackLink fallback="/tableau-de-bord" />
      <Card className="space-y-4">
        <h1 className="text-title font-semibold">Changer le mot de passe</h1>
        <PasswordForm />
      </Card>
    </div>
  );
}
