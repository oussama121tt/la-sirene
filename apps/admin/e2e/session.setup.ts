// Une connexion partagée par les tests qui ont besoin d'une session : /login est
// limité à 5 requêtes par minute.
import { expect, test as setup } from '@playwright/test';
import { E2E_ADMIN, SESSION_FILE } from './admin';

setup('ouvre une session', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Adresse e-mail').fill(E2E_ADMIN.email);
  await page
    .getByLabel('Mot de passe', { exact: true })
    .fill(E2E_ADMIN.password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL('/tableau-de-bord');
  await page.context().storageState({ path: SESSION_FILE });
});
