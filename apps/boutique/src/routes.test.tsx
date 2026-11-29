// Chaque page de l'application doit figurer dans la liste anti-débordement.
import { BOUTIQUE_ROUTES } from '../../../packages/config/e2e-routes';

const pages = Object.keys(import.meta.glob('./app/**/page.tsx')).filter(
  // Page d'aperçu : réservée au développement, jamais vérifiée en production.
  (file) => !file.includes('/apercu-composants/'),
);

const toRoute = (file: string) =>
  file
    .replace('./app', '')
    .replace('/page.tsx', '')
    .replace(/\/\([^)]*\)/g, '') || '/';

describe('liste anti-débordement', () => {
  it('contient toutes les pages', () => {
    const listed = BOUTIQUE_ROUTES.map((route) => route.path);
    expect(pages.length).toBeGreaterThan(0);
    expect(listed).toEqual(expect.arrayContaining(pages.map(toRoute)));
  });
});
