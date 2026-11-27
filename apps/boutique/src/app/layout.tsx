import type { Metadata, Viewport } from 'next';
import { Inter, Oswald } from 'next/font/google';
import type { ReactNode } from 'react';
import { BottomNav } from '../components/bottom-nav';
import { Header } from '../components/header';
import './globals.css';

// Téléchargées à la compilation puis servies par l'application elle-même.
const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-inter',
});
const oswald = Oswald({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-oswald',
});

export const metadata: Metadata = {
  title: { default: 'La Sirène', template: '%s · La Sirène' },
  description: 'Matériel de pêche en Tunisie.',
};

export const viewport: Viewport = {
  themeColor: '#144e76',
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={`${inter.variable} ${oswald.variable}`}>
      <body className="min-h-dvh antialiased">
        <Header />
        {/* Marge basse : la barre fixe ne masque pas le contenu. */}
        <main className="mx-auto w-full max-w-5xl px-4 py-6 pb-28 lg:pb-8">
          {children}
        </main>
        <BottomNav />
      </body>
    </html>
  );
}
