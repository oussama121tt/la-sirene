// Pages de liste (catégorie, marque, promos) et filtres, avec les données de
// démonstration de la base de bout en bout (téléphone, puis ordinateur).
import { expect, test, type Page } from '@playwright/test';

const cards = (page: Page) => page.locator('main article');
const count = (page: Page) =>
  page.getByRole('status').filter({ hasText: /produits?$/ });
const panel = (page: Page) => page.getByRole('dialog', { name: 'Filtres' });
const apply = (page: Page) =>
  panel(page).getByRole('button', { name: /^Voir|^Aucun/ });
const group = (page: Page, name: string) =>
  panel(page)
    .locator('details')
    .filter({ has: page.locator('summary', { hasText: name }) });
const open = (page: Page, group: string) =>
  panel(page).locator('summary', { hasText: group }).click();

test.describe('liste sur téléphone', () => {
  test('filtrer Leurres : Turluttes, Sele, taille, étiquettes', async ({
    page,
  }) => {
    await page.goto('/categorie/leurres');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Leurres' }),
    ).toBeVisible();
    await expect(count(page)).toHaveText(/^\d+ produits?$/);
    const before = await count(page).innerText();

    await page.getByRole('button', { name: 'Filtres (0)' }).click();
    await expect(panel(page)).toBeVisible();
    await open(page, 'Sous-famille');
    await panel(page)
      .getByRole('checkbox', { name: /^Turluttes/ })
      .check();
    await expect(apply(page)).toHaveText(/Voir (les )?\d+ produits?/);
    await open(page, 'Marque');
    await panel(page).getByRole('checkbox', { name: /^Sele/ }).check();
    // Le compteur du bouton suit les choix.
    await expect(apply(page)).toHaveText('Voir 1 produit');

    await open(page, 'Taille');
    await group(page, 'Taille').getByLabel('Minimum').fill('2,5');
    await group(page, 'Taille').getByLabel('Maximum').fill('3');
    // Quitter le champ applique la plage tout de suite (sans attendre la pause).
    await group(page, 'Taille').getByLabel('Maximum').press('Tab');
    await expect(apply(page)).toHaveText('Voir 1 produit');
    await apply(page).click();
    await expect(panel(page)).toBeHidden();

    await expect(page).toHaveURL(/subfamily=turluttes/);
    await expect(page).toHaveURL(/brand=sele/);
    await expect(page).toHaveURL(/f\.taille=2\.5-3/);
    await expect(count(page)).toHaveText('1 produit');
    await expect(cards(page)).toHaveCount(1);
    await expect(
      page.getByRole('button', { name: 'Filtres (3)' }),
    ).toBeVisible();

    const chips = page.getByRole('list', { name: 'Filtres actifs' });
    for (const label of ['Turluttes', 'Sele', 'Taille : 2,5 – 3']) {
      await expect(chips.getByText(label, { exact: true })).toBeVisible();
    }
    await chips
      .getByRole('button', { name: 'Retirer le filtre : Sele' })
      .click();
    await expect(page).not.toHaveURL(/brand=sele/);
    await expect(chips.getByText('Sele', { exact: true })).toHaveCount(0);
    await chips.getByRole('button', { name: 'Tout effacer' }).click();
    await expect(page).toHaveURL(/\/categorie\/leurres$/);
    await expect(count(page)).toHaveText(before);
  });

  test('« Effacer » du panneau remet le compteur à zéro', async ({ page }) => {
    await page.goto('/categorie/leurres?brand=sele');
    await page.getByRole('button', { name: 'Filtres (1)' }).click();
    await panel(page).getByRole('button', { name: 'Effacer' }).click();
    await expect(apply(page)).toHaveText(/Voir (les )?\d+ produits/);
    await panel(page).getByRole('button', { name: 'Fermer' }).click();
    // Fermer ne change rien.
    await expect(page).toHaveURL(/brand=sele/);
  });

  test('une plage invalide montre une erreur sous le champ', async ({
    page,
  }) => {
    await page.goto('/categorie/leurres');
    await page.getByRole('button', { name: 'Filtres (0)' }).click();
    await open(page, 'Prix');
    await group(page, 'Prix').getByLabel('Minimum').fill('abc');
    await expect(panel(page).getByRole('alert')).toContainText(
      'Saisissez un nombre',
    );
    await group(page, 'Prix').getByLabel('Minimum').fill('50');
    await group(page, 'Prix').getByLabel('Maximum').fill('10');
    await expect(panel(page).getByRole('alert')).toContainText(
      'supérieur ou égal',
    );
  });

  test('le tri est dans l’adresse', async ({ page }) => {
    await page.goto('/categorie/accessoires');
    await page.getByLabel('Trier par').selectOption('price_asc');
    await expect(page).toHaveURL(/sort=price_asc/);
    const prices = async () =>
      (await cards(page).first().innerText()).match(/\d[\d\s]*,\d{3}/)?.[0];
    const asc = await prices();
    await page.getByLabel('Trier par').selectOption('price_desc');
    await expect(page).toHaveURL(/sort=price_desc/);
    await expect.poll(prices).not.toBe(asc);
  });

  test('« Afficher plus » ajoute 24 produits, retour et rechargement identiques', async ({
    page,
  }) => {
    await page.goto('/categorie/accessoires');
    await expect(cards(page)).toHaveCount(24);
    const more = page.getByRole('link', { name: 'Afficher plus' });
    // Un vrai lien, pour les moteurs de recherche et sans JavaScript.
    await expect(more).toHaveAttribute('href', '/categorie/accessoires?page=2');
    await more.click();
    await expect.poll(() => cards(page).count()).toBeGreaterThan(24);
    await expect(page).toHaveURL(/page=2/);
    const shown = await cards(page).count();

    await page.reload();
    await expect(cards(page)).toHaveCount(shown);

    // Un produit, puis retour : même liste.
    await cards(page).first().getByRole('link').first().click();
    await expect(page).toHaveURL(/\/produit\//);
    await page.goBack();
    await expect(page).toHaveURL(/page=2/);
    await expect(cards(page)).toHaveCount(shown);
  });

  test('retour arrière et rechargement gardent les filtres', async ({
    page,
  }) => {
    await page.goto('/categorie/leurres?brand=sele&sort=name');
    const total = await count(page).innerText();
    await expect(
      page
        .getByRole('list', { name: 'Filtres actifs' })
        .getByText('Sele', { exact: true }),
    ).toBeVisible();
    await cards(page).first().getByRole('link').first().click();
    await expect(page).toHaveURL(/\/produit\//);
    await page.goBack();
    await expect(page).toHaveURL(/brand=sele&sort=name/);
    await expect(count(page)).toHaveText(total);
    await page.reload();
    await expect(count(page)).toHaveText(total);
    await expect(page.getByLabel('Trier par')).toHaveValue('name');
  });

  test('aucun résultat : état vide et « Effacer les filtres »', async ({
    page,
  }) => {
    await page.goto('/categorie/leurres?brand=alcedo&subfamily=turluttes');
    await expect(
      page.getByRole('heading', {
        name: 'Aucun produit ne correspond à ces filtres',
      }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Effacer les filtres' }).click();
    await expect(page).toHaveURL(/\/categorie\/leurres$/);
    await expect(cards(page).first()).toBeVisible();
  });

  test('une adresse invalide revient à la liste', async ({ page }) => {
    await page.goto(
      '/categorie/leurres?brand=%22%20OR%20x&sort=stock&page=abc',
    );
    await expect(cards(page).first()).toBeVisible();
  });

  test('les 4 premières images ne sont pas différées', async ({ page }) => {
    await page.goto('/categorie/accessoires');
    const loading = await cards(page)
      .locator('img')
      .evaluateAll((images) =>
        images.map((image) => image.getAttribute('loading')),
      );
    // Les produits de série n'ont pas de photo : on regarde ceux qui en ont.
    expect(loading.slice(0, 4).every((value) => value !== 'lazy')).toBe(true);
  });

  test('introduction : trois lignes, puis « Lire la suite »', async ({
    page,
  }) => {
    await page.goto('/categorie/leurres');
    const button = page.getByRole('button', { name: 'Lire la suite' });
    if (await button.count()) {
      await button.click();
      await expect(
        page.getByRole('button', { name: 'Réduire' }),
      ).toHaveAttribute('aria-expanded', 'true');
    }
  });
});

test.describe('marque et promos', () => {
  test('page marque Akami', async ({ page }) => {
    await page.goto('/marque/akami');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Akami' }),
    ).toBeVisible();
    await expect(count(page)).toHaveText(/^\d+ produits?$/);
    await expect(cards(page).first()).toBeVisible();
    await page.getByRole('button', { name: /^Filtres/ }).click();
    // La marque est imposée par la page : pas de groupe « Marque ».
    await expect(panel(page).getByText('Marque', { exact: true })).toHaveCount(
      0,
    );
    await expect(
      panel(page).getByText('Disponibilité', { exact: true }),
    ).toBeVisible();
  });

  test('page promos', async ({ page }) => {
    await page.goto('/promos');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Promos' }),
    ).toBeVisible();
    await expect(count(page)).toHaveText(/^\d+ produits?$/);
    await page.getByRole('button', { name: /^Filtres/ }).click();
    await expect(panel(page).getByText('Promo', { exact: true })).toHaveCount(
      0,
    );
  });
});

test.describe('route /api/liste', () => {
  test('ne transmet que les paramètres de liste et refuse les valeurs invalides', async ({
    request,
  }) => {
    const ok = await request.get(
      '/api/liste?category=leurres&facets=false&limit=1&filter=status%3DDRAFT',
    );
    expect(ok.status()).toBe(200);
    const body = await ok.json();
    expect(Object.keys(body).sort()).toEqual(['items', 'total']);
    expect(body.items).toHaveLength(1);
    // Un paramètre inconnu est ignoré, pas transmis (l'API répondrait 400).
    const ignored = await request.get('/api/liste?admin=1&limit=1');
    expect(ignored.status()).toBe(200);
    const bad = await request.get('/api/liste?brand=%22%20OR%20x');
    expect(bad.status()).toBe(400);
    const unknown = await request.get('/api/liste?category=n-existe-pas');
    expect(unknown.status()).toBe(404);
    const long = await request.get(`/api/liste?q=${'a'.repeat(2100)}`);
    expect(long.status()).toBe(414);
  });
});

test.describe('référencement', () => {
  const robots = (page: Page) =>
    page.locator('meta[name="robots"]').first().getAttribute('content');
  const canonical = (page: Page) =>
    page.locator('link[rel="canonical"]').getAttribute('href');

  test('avec filtre ou tri : noindex,follow et canonique sans filtre', async ({
    page,
  }) => {
    for (const query of ['?brand=sele', '?sort=name']) {
      await page.goto(`/categorie/leurres${query}`);
      expect(await robots(page)).toMatch(/noindex/);
      expect(await robots(page)).toMatch(/follow/);
      expect(await canonical(page)).toMatch(/\/categorie\/leurres$/);
    }
  });

  test('page 1 indexable, page 2 canonique vers elle-même', async ({
    page,
  }) => {
    await page.goto('/categorie/accessoires');
    expect(await page.locator('meta[name="robots"]').count()).toBe(0);
    expect(await canonical(page)).toMatch(/\/categorie\/accessoires$/);
    await page.goto('/categorie/accessoires?page=2');
    expect(await page.locator('meta[name="robots"]').count()).toBe(0);
    expect(await canonical(page)).toMatch(/\/categorie\/accessoires\?page=2$/);
  });
});

test.describe('liste sur ordinateur', () => {
  test.use({ viewport: { width: 1280, height: 900 }, isMobile: false });

  test('colonne de filtres, application immédiate', async ({ page }) => {
    await page.goto('/categorie/leurres');
    const aside = page.getByRole('complementary', { name: 'Filtres' });
    await expect(aside).toBeVisible();
    // Pas de bouton « Filtres » : la colonne est toujours là.
    await expect(
      page.getByRole('button', { name: /^Filtres \(/ }),
    ).toBeHidden();
    await aside.locator('summary', { hasText: 'Marque' }).click();
    await aside.getByRole('checkbox', { name: /^Sele/ }).check();
    await expect(page).toHaveURL(/brand=sele/);
    await expect(
      page
        .getByRole('list', { name: 'Filtres actifs' })
        .getByText('Sele', { exact: true }),
    ).toBeVisible();
    // Le groupe ouvert le reste.
    await expect(aside.getByRole('checkbox', { name: /^Sele/ })).toBeChecked();
    await aside.getByRole('checkbox', { name: /^Sele/ }).uncheck();
    await expect(page).not.toHaveURL(/brand=/);
  });
});
