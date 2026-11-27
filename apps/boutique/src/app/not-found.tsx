import { buttonVariants } from '@la-sirene/ui/button';
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="space-y-4 text-center">
      <h1 className="text-2xl font-semibold">Page introuvable</h1>
      <Link href="/" className={buttonVariants()}>
        Retour à l’accueil
      </Link>
    </div>
  );
}
