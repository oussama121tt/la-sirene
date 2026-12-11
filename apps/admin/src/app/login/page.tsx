import { Card } from '@la-sirene/ui/card';
import type { Metadata } from 'next';
import Link from 'next/link';
import { LoginForm } from '../../components/login-form';
import { Logo } from '../../components/logo';

export const metadata: Metadata = { title: 'Connexion' };

export default function LoginPage() {
  return (
    <main className="min-h-dvh bg-gradient-brand px-4 py-8">
      <Card className="mx-auto w-full max-w-md space-y-4">
        <div className="flex justify-center">
          <Logo size={128} />
        </div>
        <h1 className="text-title font-semibold">Connexion</h1>
        <LoginForm />
        <Link
          href="/mot-de-passe-oublie"
          className="inline-block text-sm font-semibold underline"
        >
          Mot de passe oublié ?
        </Link>
      </Card>
    </main>
  );
}
