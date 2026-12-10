// Recherche : loupe, suggestions, page de résultats (téléphone, puis ordinateur).
import { expect, test, type Page } from '@playwright/test';

const surface = (page: Page) =>
  page.getByRole('dialog', { name: 'Rechercher' });
const field = (page: Page) =>
  page.getByRole('combobox', { name: 'Rechercher' });
const openSearch = async (page: Page) => {
  await page
    .getByRole('banner')
    .getByRole('button', { name: 'Rechercher' })
    .click();
  await expect(surface(page)).toBeVisible();
};

test.describe('recherche sur téléphone', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('la loupe ouvre une surface plein écran avec le focus dans le champ', async ({
    page,
  }) => {
    const loupe = page
      .getByRole('banner')
      .getByRole('button', { name: 'Rechercher' });
    const box = await loupe.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
    await loupe.click();
    await expect(surface(page)).toBeVisible();
    await expect(field(page)).toBeFocused();
    const size = await surface(page).boundingBox();
    expect(size!.width).toBeGreaterThanOrEqual(page.viewportSize()!.width - 1);
    expect(size!.height).toBeGreaterThanOrEqual(
      page.viewportSize()!.height - 1,
    );
    // Sans saisie : raccourcis vers les techniques.
    await expect(
      surface(page).getByRole('link', { name: 'Spinning' }),
    ).toBeVisible();
    await surface(page).getByRole('button', { name: 'Annuler' }).click();
    await expect(surface(page)).toBeHidden();
  });

  test('« turlute » : suggestions, puis choix d’un produit', async ({
    page,
  }) => {
    const suggest = page.waitForResponse((res) =>
      res.url().includes('/api/search/suggest'),
    );
    await openSearch(page);
    await field(page).fill('turlute');
    // Relayé par next.config.ts (étape 4.8) : jamais l'adresse interne de
    // l'API, même origine que la page elle-même.
    expect(new URL((await suggest).url()).origin).toBe(
      new URL(page.url()).origin,
    );
    const list = surface(page).getByRole('listbox', { name: 'Suggestions' });
    await expect(list).toBeVisible();
    await expect(list.getByRole('group', { name: 'Produits' })).toBeVisible();
    const product = list.getByRole('option', { name: /Turlutte/ }).first();
    await expect(product).toBeVisible();
    // Le nombre de suggestions est annoncé.
    await expect(
      surface(page)
        .getByRole('status')
        .filter({ hasText: /suggestions?$/ }),
    ).toBeVisible();
    await expect(
      list.getByRole('option', {
        name: /Voir tous les résultats pour « turlute »/,
      }),
    ).toBeVisible();
    await product.click();
    await expect(page).toHaveURL(/\/produit\//);
    await expect(surface(page)).toBeHidden();
  });

  test('« canne » puis Entrée : résultats et filtres', async ({ page }) => {
    await openSearch(page);
    await field(page).fill('canne');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/recherche?q=canne');
    const title = page.getByRole('heading', { level: 1 });
    await expect(title).toHaveText(/^Résultats pour « canne » \(\d+\)$/);
    const total = Number((await title.innerText()).match(/\((\d+)\)/)![1]);
    expect(total).toBeGreaterThan(0);
    await expect(page.getByLabel('Trier par')).toHaveValue('relevance');

    // Les filtres s'appliquent aux résultats, et « q » reste dans l'adresse.
    await page.getByRole('button', { name: 'Filtres (0)' }).click();
    const panel = page.getByRole('dialog', { name: 'Filtres' });
    await panel.locator('summary', { hasText: 'Marque' }).click();
    await panel.getByRole('checkbox', { name: /^Akami/ }).check();
    await panel.getByRole('button', { name: /^Voir/ }).click();
    await expect(page).toHaveURL(/q=canne/);
    await expect(page).toHaveURL(/brand=akami/);
    await expect(
      page.getByRole('list', { name: 'Filtres actifs' }).getByText('Akami'),
    ).toBeVisible();
    const filtered = Number((await title.innerText()).match(/\((\d+)\)/)![1]);
    expect(filtered).toBeLessThanOrEqual(total);
  });

  test('recherches récentes : gardées, puis effacées', async ({ page }) => {
    await openSearch(page);
    await field(page).fill('moulinet');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/recherche?q=moulinet');
    await page.goto('/');
    await openSearch(page);
    const recent = surface(page).getByRole('region', {
      name: 'Recherches récentes',
    });
    await expect(recent.getByRole('link', { name: 'moulinet' })).toBeVisible();
    await recent.getByRole('button', { name: 'Effacer' }).click();
    await expect(recent).toHaveCount(0);
    await page.reload();
    await openSearch(page);
    await expect(
      surface(page).getByRole('link', { name: 'moulinet' }),
    ).toHaveCount(0);
  });

  test('cinq recherches récentes au plus', async ({ page }) => {
    for (const q of ['canne', 'moulinet', 'turlute', 'jig', 'perles', 'sac']) {
      await page.goto(`/recherche?q=${q}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    }
    await page.goto('/');
    await openSearch(page);
    await expect(
      surface(page)
        .getByRole('region', { name: 'Recherches récentes' })
        .getByRole('link'),
    ).toHaveCount(5);
  });

  test('aucun résultat : conseil, raccourcis et téléphone', async ({
    page,
  }) => {
    await page.goto('/recherche?q=zzqqxx');
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: /Résultats pour « zzqqxx » \(0\)/,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Aucun résultat pour « zzqqxx »' }),
    ).toBeVisible();
    // Portée à <main> : la route a un loading.tsx, donc une limite Suspense
    // implicite. Sous charge, le flux SSR peut laisser un nœud de
    // remplacement caché (hors de <main>, absent de l'arbre d'accessibilité)
    // portant le même texte ; getByText seul le trouverait aussi (il ignore
    // la visibilité pour la résolution stricte) et ferait échouer le test à
    // tort. Même portée que les autres assertions de ce test (liste
    // « Nos techniques », lien « Appeler »).
    await expect(
      page.getByRole('main').getByText(/Vérifiez l’orthographe/),
    ).toBeVisible();
    await expect(
      page
        .getByRole('list', { name: 'Nos techniques' })
        .getByRole('link', { name: 'Spinning' }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Appeler la boutique' }),
    ).toHaveAttribute('href', /^tel:\+216/);
  });

  test('la page de résultats a son champ, prérempli, pour modifier la recherche', async ({
    page,
  }) => {
    await page.goto('/recherche?q=canne');
    const input = page.getByRole('combobox', { name: 'Modifier la recherche' });
    await expect(input).toBeVisible();
    await expect(input).toHaveValue('canne');
    // Sur téléphone, le champ est dans la page : pas besoin de l'en-tête.
    await expect(input).toBeInViewport();
    await input.fill('moulinet');
    await expect(
      page.getByRole('option', { name: /Moulinet/ }).first(),
    ).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/recherche?q=moulinet');
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: /^Résultats pour « moulinet »/,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole('combobox', { name: 'Modifier la recherche' }),
    ).toHaveValue('moulinet');
  });

  test('sans saisie : invitation à chercher', async ({ page }) => {
    await page.goto('/recherche');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Recherche' }),
    ).toBeVisible();
    await expect(page.getByText('Que cherchez-vous ?')).toBeVisible();
  });

  test('la page de résultats n’est pas référencée (noindex,follow)', async ({
    page,
  }) => {
    for (const path of ['/recherche?q=canne', '/recherche']) {
      await page.goto(path);
      const robots = await page
        .locator('meta[name="robots"]')
        .first()
        .getAttribute('content');
      expect(robots).toMatch(/noindex/);
      expect(robots).toMatch(/follow/);
    }
  });

  test('clavier : flèches, Entrée et Échap', async ({ page }) => {
    await openSearch(page);
    await field(page).fill('turlute');
    const options = surface(page).getByRole('option');
    await expect(options.filter({ hasText: /Turlutte/ }).first()).toBeVisible();
    await expect(field(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(field(page)).toHaveAttribute('aria-autocomplete', 'list');

    await page.keyboard.press('ArrowDown');
    await expect(options.first()).toHaveAttribute('aria-selected', 'true');
    const activeId = await options.first().getAttribute('id');
    await expect(field(page)).toHaveAttribute(
      'aria-activedescendant',
      activeId!,
    );
    await page.keyboard.press('ArrowDown');
    await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowUp');
    await expect(options.first()).toHaveAttribute('aria-selected', 'true');
    // ArrowUp depuis la première : on revient à la dernière (« Voir tous »).
    await page.keyboard.press('ArrowUp');
    await expect(options.last()).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/recherche?q=turlute');

    // Échap ferme la surface.
    await page.goto('/');
    await openSearch(page);
    await page.keyboard.press('Escape');
    await expect(surface(page)).toBeHidden();
    await expect(
      page.getByRole('banner').getByRole('button', { name: 'Rechercher' }),
    ).toBeFocused();
  });

  test('2 caractères minimum, 200 ms de délai, requête précédente annulée', async ({
    page,
  }) => {
    const seen: string[] = [];
    const aborted: string[] = [];
    page.on('requestfailed', (request) => {
      if (request.url().includes('/api/search/suggest')) {
        aborted.push(new URL(request.url()).searchParams.get('q') ?? '');
      }
    });
    await page.route('**/api/search/suggest**', async (route) => {
      const q = new URL(route.request().url()).searchParams.get('q') ?? '';
      seen.push(q);
      // La réponse à « tur » est lente : « turl » doit l'annuler.
      if (q === 'tur')
        await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue().catch(() => undefined);
    });
    await openSearch(page);

    // Un seul caractère : aucune requête.
    await field(page).fill('t');
    await page.waitForTimeout(500);
    expect(seen).toEqual([]);

    // Frappes rapprochées (moins de 200 ms) : une seule requête, la dernière.
    await field(page).pressSequentially('urlu', { delay: 50 });
    await expect(
      surface(page)
        .getByRole('option', { name: /Turlutte/ })
        .first(),
    ).toBeVisible();
    expect(seen).toEqual(['turlu']);

    // « tur » lente, puis « turl » : la première est annulée.
    await field(page).fill('tur');
    await expect.poll(() => seen.includes('tur')).toBe(true);
    await field(page).fill('turl');
    await expect.poll(() => aborted.includes('tur')).toBe(true);
    await expect(
      surface(page)
        .getByRole('option', { name: /Turlutte/ })
        .first(),
    ).toBeVisible();
  });

  test('suggestions indisponibles : message, la recherche reste possible', async ({
    page,
  }) => {
    await page.route('**/api/search/suggest**', (route) =>
      route.fulfill({ status: 503, body: '{}' }),
    );
    await openSearch(page);
    await field(page).fill('canne');
    await expect(
      surface(page)
        .getByText(/suggestions sont indisponibles/)
        .first(),
    ).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/recherche?q=canne');
  });
});

test.describe('recherche sur ordinateur', () => {
  test.use({ viewport: { width: 1280, height: 900 }, isMobile: false });

  test('le champ est dans l’en-tête, la liste s’ouvre dessous', async ({
    page,
  }) => {
    await page.goto('/');
    const header = page.getByRole('banner');
    await expect(
      header.getByRole('button', { name: 'Rechercher' }),
    ).toBeHidden();
    const input = header.getByRole('combobox', { name: 'Rechercher' });
    await expect(input).toBeVisible();
    await input.fill('turlute');
    const list = header.getByRole('listbox', { name: 'Suggestions' });
    await expect(list.getByRole('option').first()).toBeVisible();
    // Échap ferme la liste, un second Échap vide le champ.
    await page.keyboard.press('Escape');
    await expect(list).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(input).toHaveValue('');
    await input.fill('canne');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/recherche?q=canne');
  });

  test('le champ de l’accueil ne fait pas doublon avec celui de l’en-tête', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(
      page.getByRole('main').getByRole('button', { name: 'Rechercher' }),
    ).toBeHidden();
  });
});
