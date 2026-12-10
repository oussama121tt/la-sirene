// Chaque page de l'application doit figurer dans la liste anti-débordement.
import { BOUTIQUE_ROUTES } from '../../../packages/config/e2e-routes';

const pages = Object.keys(import.meta.glob('./app/**/page.tsx'));

// « ./app/(accueil)/page.tsx » → « / ». Les pages d'adresse variable
// ([slug], [numero]…) restent sous leur forme crochetée, comme dans
// e2e-routes.ts (route.path, jamais route.url).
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
