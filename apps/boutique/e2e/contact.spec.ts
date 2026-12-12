// Formulaire de contact et pages légales, sur un écran de téléphone.
import { expect, test } from '@playwright/test';

test('le formulaire de contact signale les champs puis envoie le message', async ({
  page,
}) => {
  await page.goto('/contact');
  await expect(
    page.getByRole('heading', { level: 2, name: 'Écrivez-nous' }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Envoyer le message' }).click();
  await expect(page.getByText('Indiquez votre nom.')).toBeVisible();
  await expect(
    page.getByText('Indiquez une adresse e-mail ou un numéro de téléphone.'),
  ).toBeVisible();

  await page.getByLabel('Votre nom').fill('Karim Ben Salah');
  await page.getByLabel('Votre e-mail ou votre téléphone').fill('22 345 678');
  await page
    .getByLabel('Votre message')
    .fill('Bonjour, avez-vous des palmes de plongée en taille 43 ?');
  // Le champ piège n'est ni visible ni atteignable au clavier.
  await expect(page.locator('input[name="website"]')).not.toBeInViewport();
  await page.getByRole('button', { name: 'Envoyer le message' }).click();
  await expect(page.getByRole('status')).toContainText('votre message est envoyé');
});

test('un lien dans le message est refusé par le serveur', async ({ page }) => {
  await page.goto('/contact');
  await page.getByLabel('Votre nom').fill('Karim Ben Salah');
  await page.getByLabel('Votre e-mail ou votre téléphone').fill('karim@example.tn');
  await page
    .getByLabel('Votre message')
    .fill('Gagnez vite sur https://exemple.com/offre maintenant');
  await page.getByRole('button', { name: 'Envoyer le message' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'liens ne sont pas acceptés' }),
  ).toBeVisible();
});

test('le pied de page mène aux quatre pages légales, sans crochet visible', async ({
  page,
}) => {
  for (const [label, heading] of [
    ['Conditions de vente', 'Conditions générales de vente'],
    ['Mentions légales', 'Mentions légales'],
    ['Confidentialité', 'Politique de confidentialité'],
    ['Cookies', 'Cookies et stockage'],
  ] as const) {
    await page.goto('/');
    await page
      .getByRole('navigation', { name: 'Liens du pied de page' })
      .getByRole('link', { name: label })
      .click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(heading);
    // Un champ non rempli n'apparaît jamais sous la forme « [Champ] ».
    await expect(page.getByRole('main')).not.toContainText(/\[[A-Za-zÉÀ][^\]]*\]/);
  }
});
