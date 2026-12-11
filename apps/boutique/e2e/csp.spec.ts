// Aucune violation de la CSP sur aucune page publique : le script en ligne
// de Next doit toujours porter le nonce courant (voir middleware.ts).
import { expect, test } from '@playwright/test';
import { BOUTIQUE_ROUTES } from '../../../packages/config/e2e-routes';

test('aucune violation CSP, sur aucune page publique', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) {
      violations.push(`${message.location().url} — ${message.text()}`);
    }
  });

  for (const route of BOUTIQUE_ROUTES.filter((r) => !r.auth)) {
    await page.goto(route.url ?? route.path);
    await expect(
      page.getByRole('heading', { level: 1, name: route.heading, exact: true }),
    ).toBeVisible();
  }

  expect(violations).toEqual([]);
});
