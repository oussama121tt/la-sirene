// Les trois univers : page, fil d'Ariane, recherche, 404 ; onglets sur ordinateur.
import { expect, test } from '@playwright/test';

test.describe('pages d’univers', () => {
  test('Pêche : familles, techniques et produits avec les filtres', async ({
    page,
  }) => {
    await page.goto('/univers/peche');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Pêche' }),
    ).toBeVisible();
    await expect(
      page.getByRole('navigation', { name: 'Fil d\'Ariane' }),
    ).toContainText('Accueil');
    const families = page.getByRole('region', { name: 'Familles Pêche' });
    for (const name of ['Cannes', 'Moulinets', 'Leurres']) {
      await expect(families.getByRole('link', { name: new RegExp(name) })).toBeVisible();
    }
    // Pas de famille de Camping ici.
    await expect(families.getByRole('link', { name: /Tentes/ })).toHaveCount(0);
    await expect(
      page.getByRole('region', { name: 'Techniques' }).getByRole('link'),
    ).not.toHaveCount(0);
    // Les produits de Pêche seulement, avec les filtres existants.
    const products = page.getByRole('region', { name: 'Produits Pêche' });
    await expect(products.getByRole('link', { name: /Canne/ }).first()).toBeVisible();
    await expect(products.getByRole('link', { name: /Tente/ })).toHaveCount(0);
    await expect(
      products.getByRole('button', { name: /^Filtres/ }),
    ).toBeVisible();
  });

  test('Camping : ses familles et son produit, sans techniques', async ({
    page,
  }) => {
    await page.goto('/univers/camping');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Camping' }),
    ).toBeVisible();
    const families = page.getByRole('region', { name: 'Familles Camping' });
    for (const name of ['Tentes', 'Couchage', 'Mobilier', 'Cuisine et glacières']) {
      await expect(families.getByRole('link', { name: new RegExp(name) })).toBeVisible();
    }
    await expect(page.getByRole('region', { name: 'Techniques' })).toHaveCount(0);
    await expect(
      page.getByRole('link', { name: /Tente dôme 4 places/ }).first(),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: /Canne/ })).toHaveCount(0);
  });

  test('Plongée : famille de chasse sous-marine et produits', async ({
    page,
  }) => {
    await page.goto('/univers/plongee');
    const families = page.getByRole('region', { name: 'Familles Plongée' });
    for (const name of ['Masques et tubas', 'Palmes', 'Combinaisons', 'Chasse sous-marine']) {
      await expect(families.getByRole('link', { name: new RegExp(name) })).toBeVisible();
    }
    await expect(
      page.getByRole('link', { name: /Palmes longues en carbone/ }).first(),
    ).toBeVisible();
  });

  test('un univers inconnu répond 404', async ({ page }) => {
    const response = await page.goto('/univers/n-existe-pas');
    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole('heading', { name: 'Page introuvable' }),
    ).toBeVisible();
  });

  test('le fil d’Ariane d’un produit passe par son univers', async ({
    page,
  }) => {
    await page.goto('/produit/tente-dome-4-places');
    const crumbs = page.getByRole('navigation', { name: 'Fil d\'Ariane' });
    await expect(crumbs.getByRole('link', { name: 'Camping' })).toHaveAttribute(
      'href',
      '/univers/camping',
    );
    await expect(crumbs.getByRole('link', { name: 'Tentes' })).toBeVisible();
    await page.goto('/categorie/tentes');
    await expect(
      page
        .getByRole('navigation', { name: 'Fil d\'Ariane' })
        .getByRole('link', { name: 'Camping' }),
    ).toHaveAttribute('href', '/univers/camping');
  });

  test('la liste de tous les produits a la facette « Univers »', async ({ page }) => {
    await page.goto('/produits?universe=camping');
    await expect(
      page.getByRole('link', { name: /Tente dôme 4 places/ }).first(),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: /Canne/ })).toHaveCount(0);
    await page.getByRole('button', { name: /^Filtres/ }).click();
    const panel = page.getByRole('dialog', { name: 'Filtres' });
    await expect(panel.locator('summary', { hasText: 'Univers' })).toBeVisible();
  });
});

test.describe('onglets des univers, sur ordinateur', () => {
  test.use({ viewport: { width: 1280, height: 900 }, isMobile: false });

  test('les univers sont les premiers onglets et déplient leurs familles', async ({
    page,
  }) => {
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Pages' });
    await expect(nav.getByRole('link').first()).toHaveText('Pêche');
    await nav.getByRole('button', { name: 'Familles de l’univers Camping' }).click();
    const panel = page.getByRole('region', { name: 'Familles Camping' });
    await expect(panel.getByRole('link', { name: 'Tentes' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await nav.getByRole('link', { name: 'Plongée' }).click();
    await expect(page).toHaveURL('/univers/plongee');
    await expect(nav.getByRole('link', { name: 'Plongée' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});
