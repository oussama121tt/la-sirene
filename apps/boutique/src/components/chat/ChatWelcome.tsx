'use client';

import { cn } from '@la-sirene/ui/cn';
import { QuickReplies } from './QuickReplies';

export interface ChatWelcomeProps {
  suggestions?: string[];
  onPick: (text: string) => void;
  className?: string;
}

const DEFAULT_SUGGESTIONS = [
  'Quelle canne pour le surfcasting ?',
  'Quelles turluttes pour le calamar ?',
  'Où en est ma commande ?',
  'Être rappelé',
];

/** Premier message du conseiller et questions de départ. */
export function ChatWelcome({
  suggestions = DEFAULT_SUGGESTIONS,
  onPick,
  className,
}: ChatWelcomeProps) {
  return (
    <section className={cn('space-y-3', className)}>
      <p className="rounded-ui border border-line bg-white p-3 text-ink">
        Bonjour ! Je peux vous aider à choisir une canne, un moulinet, des
        turluttes… ou retrouver votre commande.
      </p>
      <QuickReplies suggestions={suggestions} onPick={onPick} />
    </section>
  );
}
