// Réglages de la boutique (ADMIN), sur un écran de téléphone.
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
  await page.goto('/tableau-de-bord');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page
    .getByRole('dialog', { name: 'Menu' })
    .getByRole('link', { name: 'Réglages' })
    .click();
  await expect(page).toHaveURL('/reglages');
});

test.afterAll(async () => {
  await page.context().close();
});

test('la page Réglages affiche ses sections', async () => {
  await expect(
    page.getByRole('heading', { level: 1, name: 'Réglages' }),
  ).toBeVisible();
  for (const title of [
    'La boutique',
    'Textes de la boutique',
    'Frais de livraison',
    'E-mails envoyés aux clients',
    'Alertes pour l’équipe',
  ]) {
    await expect(
      page.getByRole('heading', { name: title, exact: true }),
    ).toBeVisible();
  }
});

test('un numéro invalide est signalé sous le champ', async () => {
  await page.getByLabel('Téléphone').fill('+33 6 12 34 56 78');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Numéro tunisien invalide')).toBeVisible();
});

test('enregistre, puis relit les valeurs normalisées', async () => {
  await page.getByLabel('Téléphone').fill('22 345 678');
  await page.getByLabel('Adresse').fill('Rue du Port, Sfax');
  await page.getByLabel('Frais par défaut (DT)').fill('7,500');
  await page.getByLabel('Livraison gratuite à partir de (DT)').fill('150');
  await page.getByText('Prix par gouvernorat (facultatif)').click();
  await page.getByLabel('Tunis', { exact: true }).fill('5');
  await page.getByLabel('E-mail pour les alertes').fill('Equipe@Example.com');
  await page.getByRole('switch', { name: 'Commande annulée' }).click();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Réglages enregistrés.')).toBeVisible();
  // Valeurs normalisées par l'API.
  await expect(page.getByLabel('Téléphone')).toHaveValue('+21622345678');
  await expect(page.getByLabel('Frais par défaut (DT)')).toHaveValue('7,500');
  await expect(page.getByLabel('E-mail pour les alertes')).toHaveValue(
    'equipe@example.com',
  );

  await page.reload();
  await expect(page.getByLabel('Téléphone')).toHaveValue('+21622345678');
  await expect(page.getByLabel('Adresse')).toHaveValue('Rue du Port, Sfax');
  await expect(
    page.getByRole('switch', { name: 'Commande annulée' }),
  ).toHaveAttribute('aria-checked', 'false');
});

test('une modification faite ailleurs est refusée', async () => {
  // Une seconde fenêtre enregistre d'abord.
  const other = await page.context().newPage();
  await other.goto('/reglages');
  await other.getByLabel('Adresse').fill('Autre adresse');
  await other.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(other.getByText('Réglages enregistrés.')).toBeVisible();
  await other.close();

  await page.getByLabel('Adresse').fill('Adresse périmée');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: /modifiés/ }),
  ).toBeVisible();
});
