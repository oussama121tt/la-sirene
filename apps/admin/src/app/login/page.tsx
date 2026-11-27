import { Card } from '@la-sirene/ui/card';
import type { Metadata } from 'next';
import { LoginForm } from '../../components/login-form';
import { Logo } from '../../components/logo';

export const metadata: Metadata = { title: 'Connexion' };

export default function LoginPage() {
  return (
    <div className="space-y-6">
      <div className="text-center">
        <Logo />
      </div>
      <Card className="space-y-4">
        <h1 className="text-2xl font-semibold">Connexion</h1>
        <LoginForm />
      </Card>
    </div>
  );
}
