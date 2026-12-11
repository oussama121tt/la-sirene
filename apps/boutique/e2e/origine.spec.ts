// Aucune page de la boutique ne fait d'appel réseau vers une autre origine que
// la sienne : l'API et les images passent par le relais de même origine
// (étape 4.8), ce que la CSP (connect-src 'self') exige aussi.
import { expect, test } from '@playwright/test';
import { BOUTIQUE_ROUTES } from '../../../packages/config/e2e-routes';
import { SESSION_FILE } from './customer';

const ORIGIN = 'http://localhost:3000';

// Connecté : les pages du compte en font partie.
test.use({ storageState: SESSION_FILE });

test('aucune page n’appelle une autre origine', async ({ page }) => {
  const foreign: string[] = [];
  page.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith(ORIGIN) && !/^(data|blob|about):/.test(url)) {
      foreign.push(`${request.method()} ${url}`);
    }
  });
  for (const route of BOUTIQUE_ROUTES) {
    await page.goto(route.url ?? route.path);
    await expect(
      page
        .getByRole('heading', { level: 1, name: route.heading, exact: true })
        .first(),
    ).toBeVisible();
    await page.waitForLoadState('networkidle');
  }
  expect(foreign).toEqual([]);
});
