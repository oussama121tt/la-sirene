// Ajouter un article au panier en ajoute exactement un (quantité 1) : badge,
// page /panier et localStorage. Tourne sur le build de production (e2e) ; le
// mode strict de React (pnpm dev) est couvert par cart-provider-strict.test.tsx.
import { expect, test, type Page } from '@playwright/test';

const stored = (page: Page) =>
  page.evaluate(() =>
    JSON.parse(window.localStorage.getItem('panier') ?? '[]'),
  );

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => window.localStorage.removeItem('panier'));
});

async function expectOneInCart(page: Page) {
  await expect(
    page.getByText('1 article dans le panier').first(),
  ).toBeAttached();
  const items = await stored(page);
  expect(items).toHaveLength(1);
  expect(items[0].quantity).toBe(1);
  await page.goto('/panier');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Panier' }),
  ).toBeVisible();
  // Une seule ligne, quantité 1.
  await expect(
    page.getByText('1 article dans le panier').first(),
  ).toBeAttached();
  expect(await stored(page)).toEqual(items);
}

test('depuis la fiche produit', async ({ page }) => {
  await page.goto('/produit/accessoire-sele-clip');
  await page
    .getByRole('button', { name: 'Ajouter au panier', exact: true })
    .click();
  await expect(page.getByText('Ajouté au panier').first()).toBeVisible();
  await expectOneInCart(page);
});

test('depuis « Souvent achetés ensemble »', async ({ page }) => {
  await page.goto('/produit/accessoire-sele-clip');
  const block = page.getByRole('region', { name: 'Souvent achetés ensemble' });
  await block.getByRole('button', { name: 'Ajouter' }).first().click();
  await expect(block.getByText('Ajouté au panier').first()).toBeVisible();
  await expectOneInCart(page);
});

test('un double appui rapide n’ajoute qu’un article', async ({ page }) => {
  await page.goto('/produit/accessoire-sele-clip');
  const button = page.getByRole('button', {
    name: 'Ajouter au panier',
    exact: true,
  });
  await button.dblclick();
  await expect(page.getByText('Ajouté au panier').first()).toBeVisible();
  await expectOneInCart(page);
});

test('panier : modifier la quantité et retirer', async ({ page }) => {
  await page.goto('/produit/accessoire-sele-clip');
  await page
    .getByRole('button', { name: 'Ajouter au panier', exact: true })
    .click();
  await page.goto('/panier');
  await page
    .getByRole('button', { name: /Augmenter la quantité/ })
    .first()
    .click();
  await expect.poll(async () => (await stored(page))[0]?.quantity).toBe(2);
  await page
    .getByRole('button', { name: /Diminuer la quantité/ })
    .first()
    .click();
  await expect.poll(async () => (await stored(page))[0]?.quantity).toBe(1);
  await page
    .getByRole('button', { name: /Retirer/ })
    .first()
    .click();
  await expect.poll(async () => stored(page)).toEqual([]);
});
