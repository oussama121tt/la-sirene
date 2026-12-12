// Univers : création, activation, rattachement d'une famille, sur un téléphone.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { SESSION_FILE } from './admin';

test.describe.configure({ mode: 'serial' });

let page: Page;

/** Voir products.spec.ts : /csrf est limité à 5 appels par minute. */
async function stubCsrf(context: BrowserContext) {
  const csrfToken = 'e2e-jeton-csrf-fictif';
  await context.addCookies([
    { name: 'csrf_token', value: csrfToken, domain: 'localhost', path: '/' },
  ]);
  await context.route('**/api/admin/auth/csrf', (route) =>
    route.fulfill({
      json: { csrfToken },
      headers: {
        'access-control-allow-origin': 'http://localhost:3002',
        'access-control-allow-credentials': 'true',
      },
    }),
  );
}

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ storageState: SESSION_FILE });
  await stubCsrf(context);
  page = await context.newPage();
  await page.goto('/univers');
});

test.afterAll(async () => {
  await page.context().close();
});

test('la page liste les univers et protège Pêche', async () => {
  await expect(page.getByRole('heading', { level: 1, name: 'Univers' })).toBeVisible();
  const peche = page.getByRole('listitem', { name: 'Pêche' });
  await expect(peche).toBeVisible();
  await expect(peche.getByRole('switch')).toBeDisabled();
  await expect(peche.getByRole('button', { name: /Supprimer/ })).toHaveCount(0);
});

test('crée un univers, le désactive, puis le supprime', async () => {
  await page.getByRole('button', { name: 'Nouvel univers' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nouvel univers' });
  await dialog.getByLabel('Nom').fill('Randonnée');
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  const item = page.getByRole('listitem', { name: 'Randonnée' });
  await expect(item).toBeVisible();

  page.once('dialog', (confirm) => void confirm.accept());
  await item.getByRole('switch').click();
  await expect(item.getByText('Inactif')).toBeVisible();

  await item.getByRole('button', { name: 'Supprimer Randonnée' }).click();
  await page
    .getByRole('dialog', { name: 'Supprimer l’univers' })
    .getByRole('button', { name: 'Confirmer la suppression' })
    .click();
  await expect(item).toHaveCount(0);
});

test('une famille choisit son univers', async () => {
  await page.goto('/categories');
  await page.getByRole('tab', { name: 'Familles' }).click();
  await page.getByRole('button', { name: /Nouvelle catégorie|Ajouter/ }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nom').fill('Cartes marines');
  const universe = dialog.getByLabel('Univers');
  await expect(universe).toHaveValue('universe-peche');
  await expect(universe.locator('option')).toContainText(['Pêche']);
});
