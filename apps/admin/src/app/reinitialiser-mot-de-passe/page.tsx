import { Card } from '@la-sirene/ui/card';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Logo } from '../../components/logo';
import { ResetPasswordClient } from './reset-password-client';

export const metadata: Metadata = { title: 'Nouveau mot de passe' };

export default function ResetPasswordPage() {
  return (
    <main className="min-h-dvh bg-gradient-brand px-4 py-8">
      <Card className="mx-auto w-full max-w-md space-y-4">
        <div className="flex justify-center">
          <Logo size={128} />
        </div>
        <h1 className="text-title font-semibold">Nouveau mot de passe</h1>
        <Suspense>
          <ResetPasswordClient />
        </Suspense>
      </Card>
    </main>
  );
}
