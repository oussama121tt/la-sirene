import type { Metadata } from 'next';
import { ConnexionClient } from './connexion-client';
import { pageMetadata } from '../../../lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Connexion',
  description: 'Connectez-vous avec votre numéro de téléphone.',
  path: '/compte/connexion',
  noindex: true,
});

export default function Page() {
  return (
    <div className="mx-auto max-w-md">
      {/* PhoneLoginForm/OtpStep affichent déjà un titre visible (h2). */}
      <h1 className="sr-only">Connexion</h1>
      <ConnexionClient />
    </div>
  );
}
