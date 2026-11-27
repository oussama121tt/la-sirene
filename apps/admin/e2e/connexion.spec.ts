import { expect, test, type Page } from '@playwright/test';
import { E2E_ADMIN } from './admin';

// Toute violation de la CSP fait échouer le test en cours.
let violations: string[] = [];

test.beforeEach(({ page }) => {
  violations = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) {
      violations.push(message.text());
    }
  });
});

test.afterEach(() => {
  expect(violations).toEqual([]);
});

async function signIn(page: Page, password = E2E_ADMIN.password) {
  await page.goto('/login');
  await page.getByLabel('Adresse e-mail').fill(E2E_ADMIN.email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
}

test('connexion puis tableau de bord avec le nom', async ({ page }) => {
  await signIn(page);

  await expect(page).toHaveURL('/tableau-de-bord');
  await expect(
    page.getByRole('heading', { name: `Bonjour ${E2E_ADMIN.name}` }),
  ).toBeVisible();
  await expect(page.getByText('Administrateur')).toBeVisible();
});

test('mauvais mot de passe : message d’erreur', async ({ page }) => {
  await signIn(page, 'Mauvais2026');

  // Next a aussi un « alert » vide (annonce de page) : on cible par le texte.
  await expect(
    page.getByRole('alert').filter({ hasText: 'Identifiants invalides' }),
  ).toBeVisible();
  await expect(page).toHaveURL('/login');
});

test('la déconnexion ramène vers /login', async ({ page }) => {
  await signIn(page);
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page).toHaveURL('/login');

  // La session est bien révoquée côté API.
  await page.goto('/tableau-de-bord');
  await expect(page).toHaveURL('/login');
});

test('sans session, /tableau-de-bord redirige vers /login', async ({
  page,
}) => {
  await page.goto('/tableau-de-bord');
  await expect(page).toHaveURL('/login');
});
