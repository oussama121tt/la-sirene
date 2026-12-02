// Fiche produit sur un écran de téléphone, avec les données de démonstration.
import { expect, test, type Page } from '@playwright/test';

const TURLUTTE = '/produit/turlutte-sele-eging';
const info = (page: Page) => page.locator('main > div > div').first();
const ref = async (page: Page) =>
  (await page.getByText(/^Réf\. /).innerText()).replace('Réf. ', '');
const price = (page: Page) =>
  page
    .locator('main')
    .getByText(/^\d[\d\s ]*,\d{3}\s?DT$/)
    .first();

test.describe('fiche produit', () => {
  test('de haut en bas : fil d’Ariane, titre, marque, prix, stock', async ({
    page,
  }) => {
    await page.goto(TURLUTTE);
    const crumbs = page.getByRole('navigation', { name: "Fil d'Ariane" });
    for (const name of ['Accueil', 'Leurres', 'Turluttes']) {
      await expect(crumbs.getByRole('link', { name })).toBeVisible();
    }
    await expect(
      crumbs.getByText('Turlutte Sele Eging Pro', { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Turlutte Sele Eging Pro' }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Sele' })).toHaveAttribute(
      'href',
      '/marque/sele',
    );
    await expect(page.getByText(/^Réf\. /)).toBeVisible();
    await expect(
      page
        .locator('main > div > div')
        .first()
        .getByText('En stock', { exact: true }),
    ).toBeVisible();
    // Description ouverte par défaut, les autres fermées.
    await expect(
      page.locator('details', { hasText: 'Description' }),
    ).toHaveAttribute('open', '');
    await expect(
      page.getByRole('heading', { name: 'Vous aimerez aussi' }),
    ).toBeVisible();
  });

  test('taille puis couleur : prix, référence et stock changent', async ({
    page,
  }) => {
    await page.goto(TURLUTTE);
    // Par défaut : la moins chère en stock (2,5 Rose, 18,900 DT).
    const first = await ref(page);
    await expect(price(page)).toContainText('18,900');
    await expect(page).not.toHaveURL(/\?v=/);

    const size = page.getByRole('radiogroup', { name: 'Taille' });
    const colour = page.getByRole('radiogroup', { name: 'Couleur' });
    // Orange n'existe pas en 2,5 : désactivé.
    await expect(colour.getByRole('radio', { name: /Orange/ })).toBeDisabled();

    await size.getByRole('radio', { name: /^3,0/ }).click();
    await expect(price(page)).toContainText('20,900');
    await expect(page).toHaveURL(/\?v=/);
    const second = await ref(page);
    expect(second).not.toBe(first);

    await colour.getByRole('radio', { name: /Orange/ }).click();
    const third = await ref(page);
    expect(third).not.toBe(second);
    await expect(price(page)).toContainText('20,900');
    // Il ne reste que 1 pièce : le stock change.
    await expect(info(page).getByText('En stock', { exact: true })).toHaveCount(
      0,
    );
    // 2,5 n'existe plus en Orange.
    await expect(size.getByRole('radio', { name: /^2,5/ })).toBeDisabled();

    // Rechargement : même variante, même adresse.
    const url = page.url();
    await page.reload();
    expect(page.url()).toBe(url);
    expect(await ref(page)).toBe(third);
    await expect(colour.getByRole('radio', { name: /Orange/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  test('un code ?v= inconnu est ignoré', async ({ page }) => {
    await page.goto(TURLUTTE);
    const normal = await ref(page);
    await page.goto(`${TURLUTTE}?v=N-EXISTE-PAS`);
    expect(await ref(page)).toBe(normal);
  });

  test('commander par téléphone, avec la référence', async ({ page }) => {
    await page.goto(TURLUTTE);
    const call = page
      .getByRole('link', { name: /^Commander par téléphone/ })
      .first();
    await expect(call).toHaveAttribute('href', /^tel:\+?\d+$/);
    await expect(
      page.getByText(`Indiquez la référence ${await ref(page)}`),
    ).toBeVisible();
  });

  test('sans déclinaison : pas de sélecteur', async ({ page }) => {
    await page.goto('/produit/accessoire-sele-clip');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Émerillon rapide Sele' }),
    ).toBeVisible();
    await expect(page.getByRole('radiogroup')).toHaveCount(0);
    // Un seul choix possible : la valeur reste visible, sans sélecteur.
    await expect(page.getByText('Couleur : Noir')).toBeVisible();
    await expect(page.getByText('Modèle : Taille M')).toBeVisible();
  });

  test('la barre fixe apparaît quand le bouton sort de l’écran', async ({
    page,
  }) => {
    await page.goto(TURLUTTE);
    const bar = page.getByTestId('barre-fixe');
    await expect(bar).toHaveCSS('opacity', '0');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(bar).toHaveCSS('opacity', '1');
    // Au-dessus de la barre du bas.
    const nav = await page
      .getByRole('navigation', { name: 'Navigation principale' })
      .boundingBox();
    const box = await bar.boundingBox();
    expect(box!.y + box!.height).toBeLessThanOrEqual(nav!.y + 1);
    await expect(bar.getByRole('link', { name: /^Commander/ })).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(bar).toHaveCSS('opacity', '0');
  });

  test('galerie et visionneuse', async ({ page }) => {
    await page.goto('/produit/canne-surfcasting-alcedo');
    const open = page.getByRole('button', { name: 'Agrandir l’image 1 sur 2' });
    await open.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(open).toBeFocused();
  });

  test('« Vous aimerez aussi » : même famille, sans le produit', async ({
    page,
  }) => {
    await page.goto(TURLUTTE);
    const section = page.getByRole('region', { name: 'Vous aimerez aussi' });
    const cards = section.locator('article');
    expect(await cards.count()).toBeGreaterThan(0);
    expect(await cards.count()).toBeLessThanOrEqual(8);
    await expect(
      section.getByText('Turlutte Sele Eging Pro', { exact: true }),
    ).toHaveCount(0);
  });

  test('brouillon et produit inconnu : 404', async ({ page }) => {
    for (const slug of ['canne-spinning-akami-a-completer', 'n-existe-pas']) {
      const response = await page.goto(`/produit/${slug}`);
      expect(response?.status()).toBe(404);
      await expect(
        page.getByRole('heading', { name: 'Page introuvable' }),
      ).toBeVisible();
    }
  });

  test('référencement : titre, description et image 1600 px', async ({
    page,
  }) => {
    await page.goto(TURLUTTE);
    await expect(page).toHaveTitle(/Turlutte Sele Eging Pro/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      'content',
      /\S/,
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      /-1600\.webp/,
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      /\/produit\/turlutte-sele-eging$/,
    );
  });
});
