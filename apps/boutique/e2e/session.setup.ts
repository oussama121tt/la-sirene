// Une connexion client partagée par les tests qui ont besoin d'une session.
// Idempotent : si le compte existe déjà (lancement précédent), la connexion
// suffit ; sinon l'inscription est complétée via le code lu dans Mailpit.
import { expect, test as setup } from '@playwright/test';
import { E2E_CUSTOMER, SESSION_FILE } from './customer';
import { clearMailbox, readVerificationCode } from './mailpit';

setup('ouvre une session client', async ({ page }) => {
  await page.goto('/connexion');
  await page.getByLabel('E-mail').fill(E2E_CUSTOMER.email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(E2E_CUSTOMER.password);
  await page.getByRole('button', { name: 'Se connecter' }).click();

  const alreadyConnected = page
    .waitForURL('/compte', { timeout: 3_000 })
    .then(() => true)
    .catch(() => false);

  if (!(await alreadyConnected)) {
    // Premier lancement : le compte n'existe pas encore.
    await page.goto('/inscription');
    await clearMailbox();
    await page.getByLabel('Nom et prénom').fill(E2E_CUSTOMER.fullName);
    await page.getByLabel('E-mail').fill(E2E_CUSTOMER.email);
    await page.getByLabel('Mot de passe', { exact: true }).fill(E2E_CUSTOMER.password);
    await page
      .getByLabel('Confirmer le mot de passe')
      .fill(E2E_CUSTOMER.password);
    await page.getByRole('button', { name: 'Créer mon compte' }).click();

    const code = await readVerificationCode(E2E_CUSTOMER.email);
    await page.getByLabel('Code reçu par e-mail').fill(code);
    await expect(
      page.getByRole('link', { name: 'Se connecter' }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Se connecter' }).click();

    await page.getByLabel('E-mail').fill(E2E_CUSTOMER.email);
    await page.getByLabel('Mot de passe', { exact: true }).fill(E2E_CUSTOMER.password);
    await page.getByRole('button', { name: 'Se connecter' }).click();
  }

  await expect(page).toHaveURL('/compte');
  await page.context().storageState({ path: SESSION_FILE });
});
