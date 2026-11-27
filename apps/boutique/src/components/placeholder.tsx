import { Card } from '@la-sirene/ui/card';

/** Page provisoire. */
export function Placeholder({ title }: { title: string }) {
  return (
    <Card className="space-y-2">
      <h1 className="text-2xl font-semibold text-brand-navy">{title}</h1>
      <p>Cette page arrive bientôt.</p>
    </Card>
  );
}
