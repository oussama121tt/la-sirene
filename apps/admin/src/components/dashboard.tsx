'use client';

import { Badge } from '@la-sirene/ui/badge';
import { Button, buttonVariants } from '@la-sirene/ui/button';
import { Card } from '@la-sirene/ui/card';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '../lib/api';
import { errorMessage } from '../lib/error-message';
import { Alert } from './alert';
import { useAdmin, type Admin } from './auth-gate';
import { StatsPanel } from './statistiques/StatsPanel';

const ROLES: Record<Admin['role'], string> = {
  ADMIN: 'Administrateur',
  EMPLOYE: 'Employé',
};

export function Dashboard() {
  const admin = useAdmin();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function logout() {
    setPending(true);
    setError(null);
    try {
      await api('/api/admin/auth/logout', { method: 'POST' });
      router.replace('/login');
    } catch (cause) {
      setError(errorMessage(cause));
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card className="space-y-4">
        <h1 className="text-title font-semibold">Bonjour {admin.name}</h1>
        <p>
          Rôle : <Badge>{ROLES[admin.role]}</Badge>
        </p>
        {error && <Alert>{error}</Alert>}
        <Link
          href="/compte/mot-de-passe"
          className={buttonVariants({ variant: 'secondary', fullWidth: true })}
        >
          Changer mon mot de passe
        </Link>
        <Button fullWidth loading={pending} onClick={logout}>
          Se déconnecter
        </Button>
      </Card>

      <StatsPanel role={admin.role} />
    </div>
  );
}
