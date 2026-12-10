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
  const response = page.waitForResponse((res) =>
    res.url().includes('/auth/login'),
  );
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await response;
}

test('connexion puis tableau de bord avec le nom', async ({ page }) => {
  await signIn(page);

  await expect(page).toHaveURL('/tableau-de-bord');
  await expect(
    page.getByRole('heading', { name: `Bonjour ${E2E_ADMIN.name}` }),
  ).toBeVisible();
  await expect(page.getByText('Administrateur')).toBeVisible();
});

test('le cookie de session n’est jamais lisible par JavaScript (étape 4.8)', async ({
  page,
}) => {
  await signIn(page);
  await expect(page).toHaveURL('/tableau-de-bord');

  const cookies = await page.context().cookies();
  const session = cookies.find((cookie) => cookie.name === 'admin_session');
  expect(session?.httpOnly).toBe(true);
  // document.cookie ne peut lister que les cookies non httpOnly (le jeton
  // CSRF, à double dépôt, doit rester lisible : ce n'est pas lui qu'on teste).
  const visible = await page.evaluate(() => document.cookie);
  expect(visible).not.toContain('admin_session=');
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
  await expect(
    page.getByRole('button', { name: 'Se déconnecter' }),
  ).toBeVisible();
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

test('l’icône d’œil affiche puis masque le mot de passe', async ({ page }) => {
  await page.goto('/login');
  const field = page.getByLabel('Mot de passe', { exact: true });
  const show = page.getByRole('button', { name: 'Afficher le mot de passe' });
  await field.fill(E2E_ADMIN.password);
  await expect(field).toHaveAttribute('type', 'password');

  // Zone touchable de 44 px, placée à l'intérieur du champ, à droite.
  const button = (await show.boundingBox())!;
  const input = (await field.boundingBox())!;
  expect(button.width).toBe(44);
  expect(button.height).toBe(44);
  expect(button.x + button.width).toBeCloseTo(input.x + input.width, 0);
  expect(button.y).toBeCloseTo(input.y, 0);
  await expect(field).toHaveCSS('padding-right', '48px');

  await expect(show).toHaveAttribute('aria-pressed', 'false');
  await show.click();
  await expect(field).toHaveAttribute('type', 'text');
  await expect(show).toHaveAttribute('aria-pressed', 'true');
  await show.click();
  await expect(field).toHaveAttribute('type', 'password');
  await expect(show).toHaveAttribute('aria-pressed', 'false');

  // Au clavier : Tab depuis le champ, puis Entrée et Espace.
  await field.focus();
  await page.keyboard.press('Tab');
  await expect(show).toBeFocused();
  await expect(show).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Enter');
  await expect(field).toHaveAttribute('type', 'text');
  await page.keyboard.press('Space');
  await expect(field).toHaveAttribute('type', 'password');
});
