import { Card } from '@la-sirene/ui/card';

/** Page provisoire. */
export function Placeholder({ title }: { title: string }) {
  return (
    <Card className="mx-auto max-w-2xl space-y-2">
      <h1 className="text-title font-semibold text-brand-navy">{title}</h1>
      <p>Cette page arrive bientôt.</p>
    </Card>
  );
}
