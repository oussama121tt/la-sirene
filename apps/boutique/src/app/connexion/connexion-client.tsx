'use client';

import { useRouter } from 'next/navigation';
import { LoginForm, type LoginValues } from '../../components/compte/LoginForm';
import { login } from '../../lib/compte/account-api';

export function ConnexionClient() {
  const router = useRouter();

  async function handleSubmit({ email, password }: LoginValues) {
    const result = await login(email, password);
    if (!result.ok) {
      return { ok: false as const, message: result.message };
    }
    router.replace('/compte');
    return { ok: true as const };
  }

  return <LoginForm onSubmit={handleSubmit} />;
}
