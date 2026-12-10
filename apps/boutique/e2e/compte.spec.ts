import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { SESSION_FILE } from './customer';
import { clearMailbox, readVerificationCode } from './mailpit';

test.describe('Compte client', () => {
  test('inscription (code lu dans Mailpit), puis connexion', async ({ page }) => {
    const email = `e2e-${randomUUID()}@example.test`;
    await clearMailbox();

    await page.goto('/inscription');
    await page.getByLabel('Nom et prénom').fill('Nouvelle Cliente');
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Mot de passe', { exact: true }).fill('MotDePasse1');
    await page.getByLabel('Confirmer le mot de passe').fill('MotDePasse1');
    await page.getByRole('button', { name: 'Créer mon compte' }).click();

    const wrongCode = page.getByLabel('Code reçu par e-mail');
    await expect(wrongCode).toBeVisible();
    await wrongCode.fill('000000');
    await expect(page.getByText(/Code incorrect/)).toBeVisible();

    const code = await readVerificationCode(email);
    await page.getByLabel('Code reçu par e-mail').fill(code);
    await expect(page.getByText('Compte confirmé')).toBeVisible();

    await page.getByRole('link', { name: 'Se connecter' }).click();
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Mot de passe', { exact: true }).fill('MotDePasse1');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page).toHaveURL('/compte');
  });

  test.describe('connecté', () => {
    test.use({ storageState: SESSION_FILE });

    test('modifie le profil, ajoute une adresse, liste d’envies et commandes', async ({ page }) => {
      await page.goto('/compte/informations');
      await page.getByLabel('Nom et prénom').fill('Amira Ben Salah');
      await page.getByRole('button', { name: /^Enregistrer/ }).click();
      await expect(page.getByText('Informations enregistrées')).toBeVisible();

      await page.goto('/compte/adresses');
      await page.getByRole('button', { name: /Ajouter/ }).click();
      await page.getByLabel('Nom et prénom').fill('Amira Ben Salah');
      await page.getByLabel('Téléphone').fill('29990001');
      await page.getByLabel('Gouvernorat').selectOption('Tunis');
      await page.getByLabel('Ville ou délégation').fill('Tunis');
      await page.getByLabel('Adresse', { exact: true }).fill('12 rue de la Liberté');
      await page.getByRole('button', { name: /Ajouter l.adresse/ }).click();
      await expect(page.getByText('12 rue de la Liberté')).toBeVisible();

      await page.goto('/compte/envies');
      await expect(page.getByText('Votre liste d’envies est vide')).toBeVisible();

      await page.goto('/compte/commandes');
      await expect(page.getByText(/Aucune commande/)).toBeVisible();
    });
  });
});
