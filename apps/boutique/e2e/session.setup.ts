// Une connexion client partagée par les tests qui ont besoin d'une session.
import { expect, test as setup } from '@playwright/test';
import { E2E_CUSTOMER, SESSION_FILE } from './customer';

setup('ouvre une session client', async ({ page }) => {
  await page.goto('/compte/connexion');
  await page.getByLabel('Téléphone').fill(E2E_CUSTOMER.phone);
  await page.getByRole('button', { name: /^Recevoir le code/ }).click();
  await page.getByLabel(/code/i).fill(E2E_CUSTOMER.code);
  await expect(page).toHaveURL('/compte');
  await page.context().storageState({ path: SESSION_FILE });
});
