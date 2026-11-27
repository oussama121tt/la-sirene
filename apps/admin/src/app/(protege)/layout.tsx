import type { ReactNode } from 'react';
import { AdminShell } from '../../components/admin-shell';
import { AuthGate } from '../../components/auth-gate';

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGate>
      <AdminShell>{children}</AdminShell>
    </AuthGate>
  );
}
