import { buttonVariants } from '@la-sirene/ui/button';
import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-8 text-center">
      <h1 className="text-title font-semibold">Page introuvable</h1>
      <Link href="/tableau-de-bord" className={buttonVariants()}>
        Retour au tableau de bord
      </Link>
    </main>
  );
}
