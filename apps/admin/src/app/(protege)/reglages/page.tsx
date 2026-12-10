import type { Metadata } from 'next';
import { HeroPhotos } from '../../../components/hero-photos';
import { SettingsForm } from '../../../components/settings-form';

export const metadata: Metadata = { title: 'Réglages' };

export default function SettingsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <h1 className="text-title font-semibold">Réglages</h1>
      <SettingsForm />
      <HeroPhotos />
    </div>
  );
}
