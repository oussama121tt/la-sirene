'use client';

// Simple redirection pour le confort : la sécurité est assurée par l'API, qui
// vérifie la session à chaque requête.
import { Button } from '@la-sirene/ui/button';
import { Skeleton } from '@la-sirene/ui/skeleton';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { api, ApiError } from '../lib/api';
import { errorMessage } from '../lib/error-message';
import { Alert } from './alert';

export interface Admin {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'CATALOG' | 'PREPARATION' | 'SUPPORT';
}

const AdminContext = createContext<Admin | null>(null);

export function useAdmin(): Admin {
  const admin = useContext(AdminContext);
  if (!admin) {
    throw new Error('useAdmin doit être utilisé sous AuthGate.');
  }
  return admin;
}

export function AuthGate({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api<Admin>('/api/admin/auth/me').then(setAdmin, (cause: unknown) => {
      // Sur 401, le client HTTP redirige déjà vers /login.
      if (!(cause instanceof ApiError && cause.kind === 'unauthorized')) {
        setError(errorMessage(cause));
      }
    });
  }, []);

  useEffect(load, [load]);

  if (admin) {
    return <AdminContext value={admin}>{children}</AdminContext>;
  }
  if (error) {
    return (
      <main className="mx-auto max-w-md space-y-4 px-4 py-8">
        <Alert>{error}</Alert>
        <Button
          fullWidth
          onClick={() => {
            setError(null);
            load();
          }}
        >
          Réessayer
        </Button>
      </main>
    );
  }
  return (
    <div role="status" className="mx-auto max-w-md space-y-3 px-4 py-8">
      <span className="sr-only">Chargement…</span>
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="w-1/2" />
      <Skeleton className="h-11" />
    </div>
  );
}
