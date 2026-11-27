import type { ReactNode } from 'react';
import { AuthGate } from '../../components/auth-gate';
import { Logo } from '../../components/logo';

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-6">
      <header>
        <Logo />
      </header>
      <AuthGate>{children}</AuthGate>
    </div>
  );
}
