import { expect, test } from '@playwright/test';
import { SESSION_FILE } from './customer';

test.describe('Compte client', () => {
  test('refuse un mauvais code puis connecte avec le bon', async ({ page }) => {
    await page.goto('/compte/connexion');
    await page.getByLabel('Téléphone').fill('29990002');
    await page.getByRole('button', { name: /^Recevoir le code/ }).click();
    await page.getByLabel(/code/i).fill('000000');
    await expect(page.getByText(/Code incorrect/)).toBeVisible();
    await page.getByLabel(/code/i).fill('');
    await page.getByLabel(/code/i).fill('123456');
    await expect(page).toHaveURL('/compte');
    await expect(page.getByText('+216 •• ••• 002')).toBeVisible();
  });

  test.describe('connecté', () => {
    test.use({ storageState: SESSION_FILE });

    test('modifie le profil, ajoute une adresse, consulte les commandes', async ({ page }) => {
      await page.goto('/compte/informations');
      await page.getByLabel('Nom et prénom').fill('Amine Ben Salah');
      await page.getByRole('button', { name: /^Enregistrer/ }).click();
      await expect(page.getByText('Informations enregistrées')).toBeVisible();

      await page.goto('/compte/adresses');
      await page.getByRole('button', { name: /Ajouter/ }).click();
      await page.getByLabel('Nom et prénom').fill('Amine Ben Salah');
      await page.getByLabel('Téléphone').fill('29990001');
      await page.getByLabel('Gouvernorat').selectOption('Tunis');
      await page.getByLabel('Ville ou délégation').fill('Tunis');
      await page.getByLabel('Adresse', { exact: true }).fill('12 rue de la Liberté');
      await page.getByRole('button', { name: /Ajouter l.adresse/ }).click();
      await expect(page.getByText('12 rue de la Liberté')).toBeVisible();

      await page.goto('/compte/commandes');
      await expect(page.getByText(/Aucune commande/)).toBeVisible();
    });
  });
});
