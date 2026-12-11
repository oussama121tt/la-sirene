// « Souvent achetés ensemble » sur la fiche et dans le panier (téléphone).
// Les produits de démonstration d'une même famille servent de complément :
// aucune commande livrée n'est nécessaire.
import { expect, test } from '@playwright/test';

test('fiche : suggestions, ajout direct au panier', async ({ page }) => {
  await page.goto('/produit/accessoire-sele-clip');
  const block = page.getByRole('region', { name: 'Souvent achetés ensemble' });
  await expect(block).toBeVisible();
  // Jamais le produit de la fiche lui-même.
  await expect(
    block.getByText('Accessoire Sele Clip', { exact: true }),
  ).toHaveCount(0);
  const quick = block.getByRole('button', { name: 'Ajouter' }).first();
  await expect(quick).toBeVisible();
  const box = await quick.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  await quick.click();
  await expect(block.getByText('Ajouté au panier').first()).toBeVisible();
  await page.goto('/panier');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Panier' }),
  ).toBeVisible();
  await expect(
    page
      .locator('main')
      .getByRole('link', { name: 'Passer la commande' })
      .first(),
  ).toBeVisible();
});

test('panier : suggestions sans les produits déjà au panier', async ({
  page,
}) => {
  await page.goto('/produit/canne-surfcasting-alcedo');
  await page
    .getByRole('button', { name: 'Ajouter au panier', exact: true })
    .first()
    .click();
  await page.goto('/panier');
  const block = page.getByRole('region', { name: 'Souvent achetés ensemble' });
  await expect(block).toBeVisible();
  await expect(
    block.getByText('Canne surfcasting Alcedo Ocean', { exact: true }),
  ).toHaveCount(0);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
