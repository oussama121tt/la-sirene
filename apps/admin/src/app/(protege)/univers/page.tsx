import type { Metadata } from 'next';
import { UniversesManager } from '../../../components/universes-manager';

export const metadata: Metadata = { title: 'Univers' };

export default function UniversesPage() {
  return <UniversesManager />;
}
