// Changement de mot de passe, sur un écran de téléphone. Le compte « support »
// de la base de TEST n'est utilisé par aucun autre test.
import { expect, test } from '@playwright/test';
import { E2E_ADMIN, E2E_SESSIONS } from './admin';
import { stubCsrf } from './excel';
import { clearMailbox, readVerificationCode } from './mailpit';

const EMPLOYE_MOT_DE_PASSE_EMAIL = 'e2e-employe-mot-de-passe@example.com';

test('changer son mot de passe : contrôles puis déconnexion des autres appareils', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await context.addCookies([
    {
      name: 'admin_session',
      value: E2E_SESSIONS.EMPLOYE_MOT_DE_PASSE,
      domain: 'localhost',
      path: '/',
    },
  ]);
  await stubCsrf(context);
  const page = await context.newPage();
  await page.goto('/compte/mot-de-passe');
  await expect(
    page.getByRole('heading', { name: /mot de passe/i }),
  ).toBeVisible();

  const fill = async (current: string, next: string, confirm: string) => {
    await page.getByLabel('Mot de passe actuel').fill(current);
    await page.getByLabel('Nouveau mot de passe', { exact: true }).fill(next);
    await page.getByLabel('Confirmer le nouveau mot de passe').fill(confirm);
    await page.getByRole('button', { name: 'Changer le mot de passe' }).click();
  };
  const alert = page.getByRole('alert').filter({ hasText: /\S/ });

  // Contrôles faits dans le navigateur.
  await fill(E2E_ADMIN.password, 'Nouveau2026', 'Nouveau2027');
  await expect(alert).toContainText(
    'Les deux mots de passe ne correspondent pas.',
  );
  await fill(E2E_ADMIN.password, E2E_ADMIN.password, E2E_ADMIN.password);
  await expect(alert).toContainText('doit être différent de l’actuel');

  // L'API refuse aussi un mauvais mot de passe actuel.
  await fill('Mauvais2026', 'Nouveau2026', 'Nouveau2026');
  await expect(alert).toContainText('Mot de passe actuel incorrect');

  // L'icône œil existe sur les trois champs, avec une zone de 44 px.
  const eyes = page.getByRole('button', { name: 'Afficher le mot de passe' });
  await expect(eyes).toHaveCount(3);
  const box = (await eyes.nth(2).boundingBox())!;
  expect(Math.round(box.width)).toBeGreaterThanOrEqual(44);

  // Code reçu par e-mail, confirmant le changement.
  await clearMailbox();
  await fill(E2E_ADMIN.password, 'Nouveau2026', 'Nouveau2026');
  await expect(
    page.getByText(/code de confirmation a été envoyé/),
  ).toBeVisible();
  const code = await readVerificationCode(EMPLOYE_MOT_DE_PASSE_EMAIL);
  await page.getByLabel('Code reçu par e-mail').fill(code);
  await page.getByRole('button', { name: 'Confirmer' }).click();
  await expect(
    page.getByText(
      'Mot de passe modifié. Vos autres appareils ont été déconnectés.',
    ),
  ).toBeVisible();
  // Pas de défilement horizontal.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await context.close();
});
