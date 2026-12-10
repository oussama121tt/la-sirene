import type { Metadata } from 'next';
import { ResetPasswordClient } from './reset-password-client';
import { pageMetadata } from '../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Réinitialiser le mot de passe',
  description: 'Choisir un nouveau mot de passe pour son compte La Sirène.',
  path: '/reinitialiser-mot-de-passe',
  noindex: true,
});

type Props = {
  searchParams: Promise<{ jeton?: string }>;
};

export default async function Page({ searchParams }: Props) {
  const { jeton } = await searchParams;
  return (
    <div className="mx-auto w-full max-w-md space-y-6">
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Nouveau mot de passe
      </h1>
      <ResetPasswordClient token={jeton ?? null} />
    </div>
  );
}
