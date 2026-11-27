import type { ReactNode } from 'react';
import { AuthGate } from '../../components/auth-gate';
import { Logo } from '../../components/logo';

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="bg-gradient-brand-text text-white">
        <div className="mx-auto flex max-w-md items-center gap-3 px-4 py-3">
          <Logo size={40} />
          <span className="font-display text-xl font-semibold">
            Administration
          </span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-md px-4 py-6">
        <AuthGate>{children}</AuthGate>
      </main>
    </>
  );
}
