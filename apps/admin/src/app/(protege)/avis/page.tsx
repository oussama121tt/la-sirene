import type { Metadata } from 'next';
import { ModerationScreen } from '../../../components/moderation/ModerationScreen';

export const metadata: Metadata = { title: 'Avis clients' };

export default function AvisPage() {
  return <ModerationScreen />;
}
