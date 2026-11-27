// Chaque page de l'application doit figurer dans la liste anti-débordement.
import { ADMIN_ROUTES } from '../../../packages/config/e2e-routes';

const pages = Object.keys(import.meta.glob('./app/**/page.tsx'));

// « ./app/(protege)/categories/page.tsx » → « /categories ».
const toRoute = (file: string) =>
  file
    .replace('./app', '')
    .replace('/page.tsx', '')
    .replace(/\/\([^)]*\)/g, '') || '/';

describe('liste anti-débordement', () => {
  it('contient toutes les pages', () => {
    const listed = ADMIN_ROUTES.map((route) => route.path);
    expect(pages.length).toBeGreaterThan(0);
    expect(listed).toEqual(expect.arrayContaining(pages.map(toRoute)));
  });
});
