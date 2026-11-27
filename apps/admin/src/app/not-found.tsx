import { buttonVariants } from '@la-sirene/ui/button';
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="space-y-4 text-center">
      <h1 className="text-2xl font-semibold">Page introuvable</h1>
      <Link href="/tableau-de-bord" className={buttonVariants()}>
        Retour au tableau de bord
      </Link>
    </div>
  );
}
