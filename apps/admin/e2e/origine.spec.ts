// Aucune page de l'admin ne fait d'appel réseau vers une autre origine que la
// sienne : l'API passe toujours par le relais de même origine (étape 4.8), ce
// que la CSP (connect-src 'self') exige aussi.
import { expect, test } from '@playwright/test';
import { ADMIN_ROUTES } from '../../../packages/config/e2e-routes';
import { SESSION_FILE } from './admin';

const ORIGIN = 'http://localhost:3002';

test.describe('connecté', () => {
  test.use({ storageState: SESSION_FILE });

  test('aucune page n’appelle une autre origine', async ({ page }) => {
    const foreign: string[] = [];
    page.on('request', (request) => {
      const url = request.url();
      if (!url.startsWith(ORIGIN) && !/^(data|blob|about):/.test(url)) {
        foreign.push(`${request.method()} ${url}`);
      }
    });
    for (const route of ADMIN_ROUTES.filter((r) => !r.from)) {
      await page.goto(route.path);
      await expect(
        page.getByRole('heading', { name: route.heading }).first(),
      ).toBeVisible();
      // Laisse partir les appels déclenchés au chargement.
      await page.waitForLoadState('networkidle');
    }
    expect(foreign).toEqual([]);
  });
});

test('la page de connexion non plus', async ({ page }) => {
  const foreign: string[] = [];
  page.on('request', (request) => {
    if (!request.url().startsWith(ORIGIN) && !/^(data|blob|about):/.test(request.url())) {
      foreign.push(request.url());
    }
  });
  await page.goto('/login');
  await page.waitForLoadState('networkidle');
  expect(foreign).toEqual([]);
});
