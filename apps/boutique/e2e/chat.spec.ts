import { expect, test } from '@playwright/test';

const PANEL = { name: 'Notre conseiller arrive bientôt' };

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('la bulle est visible et ne recouvre pas la barre du bas', async ({
  page,
}) => {
  const bubble = page.getByRole('button', { name: 'Ouvrir le chat' });
  const nav = page.getByRole('navigation', { name: 'Navigation principale' });
  await expect(bubble).toBeInViewport({ ratio: 1 });
  await expect(nav).toBeVisible();

  const bubbleBox = (await bubble.boundingBox())!;
  const navBox = (await nav.boundingBox())!;
  expect(bubbleBox.width).toBe(56);
  expect(bubbleBox.height).toBe(56);
  expect(bubbleBox.y + bubbleBox.height).toBeLessThanOrEqual(navBox.y);
});

test('le retour du téléphone ferme le panneau sans quitter la page', async ({
  page,
}) => {
  await page
    .getByRole('navigation', { name: 'Navigation principale' })
    .getByRole('link', { name: 'Catégories' })
    .click();
  await expect(page).toHaveURL('/categories');
  const panel = page.getByRole('dialog', PANEL);

  await page.getByRole('button', { name: 'Ouvrir le chat' }).click();
  await expect(panel).toBeVisible();
  await page.goBack();
  await expect(panel).toBeHidden();
  await expect(page).toHaveURL('/categories');
});

test('Échap et le bouton ferment le panneau', async ({ page }) => {
  const bubble = page.getByRole('button', { name: 'Ouvrir le chat' });
  const panel = page.getByRole('dialog', PANEL);

  for (const close of [
    () => page.keyboard.press('Escape'),
    () => panel.getByRole('button', { name: 'Fermer' }).click(),
  ]) {
    await bubble.click();
    await expect(panel).toBeVisible();
    await close();
    await expect(panel).toBeHidden();
    // L'entrée d'historique ajoutée à l'ouverture a été retirée.
    await expect
      .poll(() => page.evaluate(() => Boolean(history.state?.chat)))
      .toBe(false);
  }
  await expect(page).toHaveURL('/');
});
