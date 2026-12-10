import { Card } from '@la-sirene/ui/card';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ForgotPasswordForm } from '../../components/forgot-password-form';
import { Logo } from '../../components/logo';

export const metadata: Metadata = { title: 'Mot de passe oublié' };

export default function ForgotPasswordPage() {
  return (
    <main className="min-h-dvh bg-gradient-brand px-4 py-8">
      <Card className="mx-auto w-full max-w-md space-y-4">
        <div className="flex justify-center">
          <Logo size={128} />
        </div>
        <h1 className="text-title font-semibold">Mot de passe oublié</h1>
        <ForgotPasswordForm />
        <Link href="/login" className="inline-block text-sm font-semibold underline">
          Retour à la connexion
        </Link>
      </Card>
    </main>
  );
}
