import type { Metadata } from 'next';
import { InscriptionClient } from './inscription-client';
import { pageMetadata } from '../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Inscription',
  description: 'Créer un compte La Sirène (facultatif pour commander).',
  path: '/inscription',
  noindex: true,
});

type Props = {
  searchParams: Promise<{ email?: string }>;
};

export default async function Page({ searchParams }: Props) {
  const { email } = await searchParams;
  return (
    <div className="mx-auto w-full max-w-md space-y-6">
      <h1 className="font-display text-title font-semibold text-brand-navy">
        Inscription
      </h1>
      <InscriptionClient initialEmail={email ?? ''} />
    </div>
  );
}
