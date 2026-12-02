import type { Metadata } from 'next';
import { ChatDemo } from './demo-client';

export const metadata: Metadata = {
  title: 'Aperçu du conseiller',
  description:
    'Page de développement, réservée à la vérification du chat du sprint 4.',
  robots: { index: false, follow: false },
};

/** Visuel d’exemple en data URI : aucune image ne vient d’Internet. */
export default function Page() {
  return (
    <div className="flex h-[70dvh] max-h-[640px] w-full flex-col overflow-hidden rounded-ui border border-line bg-white shadow-sm">
      <ChatDemo />
    </div>
  );
}
