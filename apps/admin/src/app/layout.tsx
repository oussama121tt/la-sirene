import type { Metadata, Viewport } from 'next';
import { Inter, Oswald } from 'next/font/google';
import type { ReactNode } from 'react';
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
  title: {
    default: 'La Sirène Admin',
    template: '%s · La Sirène Admin',
  },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: '#144e76',
};

// Rendu à chaque requête : indispensable au nonce de la CSP.
export const dynamic = 'force-dynamic';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={`${inter.variable} ${oswald.variable}`}>
      <body className="min-h-dvh antialiased">
        <main className="mx-auto w-full max-w-md px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
