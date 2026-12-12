// Menu, page des catégories et page d'accueil, sur un écran de téléphone, avec
// les données de démonstration de la base de bout en bout.
import { expect, test } from '@playwright/test';

const menuButton = (page: import('@playwright/test').Page) =>
  page.getByRole('button', { name: 'Menu' });

test.describe('page d’accueil', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('chaque section est là, du haut vers le bas', async ({ page }) => {
    // 1. La recherche, bien visible sous l'en-tête.
    // Le champ de l'accueil ouvre la même recherche que la loupe de l'en-tête.
    const search = page.getByRole('main').getByRole('button', {
      name: 'Rechercher',
    });
    await expect(search).toBeVisible();
    await expect(search).toContainText('Rechercher une canne, une turlutte…');
    // 2. La bannière : du texte (sans photo en base, le dégradé seul) et
    // UN SEUL bouton.
    const banner = page.getByRole('region', {
      name: "L'aventure commence ici.",
    });
    await expect(
      banner.getByRole('heading', {
        level: 1,
        name: "L'aventure commence ici.",
      }),
    ).toBeVisible();
    await expect(banner).toContainText('PÊCHE • CAMPING • OUTDOOR');
    await expect(banner).toContainText(
      'Équipez vos passions, vivez vos aventures.',
    );
    await expect(banner.locator('img')).toHaveCount(0);
    await expect(banner.getByRole('link')).toHaveCount(1);
    const cta = banner.getByRole('link', { name: 'Découvrir nos produits' });
    await expect(cta).toHaveAttribute('href', '/produits');
    // Pleine largeur sur téléphone, assez haut pour le doigt.
    const box = (await cta.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    const bannerBox = (await banner.boundingBox())!;
    expect(box.width).toBeGreaterThan(bannerBox.width * 0.7);
    // 3. Livraison et paiement, juste sous la bannière.
    const promise = page.getByRole('region', { name: 'Nos engagements' });
    await expect(promise).toContainText('Livraison partout en Tunisie');
    await expect(promise).toContainText('Paiement à la livraison');
    await expect(
      promise.getByRole('link', { name: /Conseils par téléphone/ }),
    ).toHaveAttribute('href', /^tel:\+216/);
    expect((await promise.boundingBox())!.y).toBeGreaterThan(
      bannerBox.y + bannerBox.height - 1,
    );
    // 4. Les trois univers, en grandes cartes.
    const universes = page.getByRole('region', { name: 'Nos univers' });
    for (const [name, slug] of [
      ['Pêche', 'peche'],
      ['Camping', 'camping'],
      ['Plongée', 'plongee'],
    ]) {
      await expect(
        universes.getByRole('link', { name: new RegExp(`^${name}`) }),
      ).toHaveAttribute('href', `/univers/${slug}`);
    }
    // 5. Les nouveautés, avec leur lien.
    await expect(
      page.getByRole('heading', { name: 'Nouveautés' }),
    ).toBeVisible();
    await expect(
      page
        .getByRole('list', { name: 'Nouveautés' })
        .getByRole('listitem')
        .first(),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Voir tout' }).first(),
    ).toHaveAttribute('href', '/produits?sort=newest');
    // 6. Les promos du moment, avec un prix barré.
    await expect(
      page.getByRole('heading', { name: 'Promos du moment' }),
    ).toBeVisible();
    const promos = page.getByRole('list', { name: 'Promos du moment' });
    expect(await promos.getByRole('listitem').count()).toBeGreaterThan(0);
    await expect(promos.locator('s').first()).toBeVisible();
    // 7. Les marques.
    const brands = page.getByRole('region', { name: 'Nos marques' });
    for (const name of ['Akami', 'Sele', 'DTD', 'Alcedo']) {
      await expect(brands.getByRole('link', { name })).toHaveAttribute(
        'href',
        `/marque/${name.toLowerCase()}`,
      );
    }
    // Sans ventes ni réseaux saisis : ces deux sections n'existent pas.
    await expect(
      page.getByRole('heading', { name: 'Meilleures ventes' }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('heading', { name: 'Suivez-nous' }),
    ).toHaveCount(0);
  });

  test('la recherche mène à /recherche?q=', async ({ page }) => {
    await page
      .getByRole('main')
      .getByRole('button', { name: 'Rechercher' })
      .click();
    const search = page.getByRole('dialog', { name: 'Rechercher' });
    await search.getByRole('combobox', { name: 'Rechercher' }).fill('turlutte');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/recherche?q=turlutte');
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: /^Résultats pour « turlutte »/,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: /Turlutte/ }).first(),
    ).toBeVisible();
  });

  test('le bouton de la bannière ouvre la liste de tous les produits', async ({
    page,
  }) => {
    await page.getByRole('link', { name: 'Découvrir nos produits' }).click();
    await expect(page).toHaveURL('/produits');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Tous nos produits' }),
    ).toBeVisible();
    // La vraie liste : des produits des trois univers, pas une page vide.
    await expect(
      page.getByRole('link', { name: /Canne/ }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: /Tente dôme 4 places/ }).first(),
    ).toBeVisible();
  });

  test('une carte d’univers ouvre sa page', async ({ page }) => {
    await page
      .getByRole('region', { name: 'Nos univers' })
      .getByRole('link', { name: /^Camping/ })
      .click();
    await expect(page).toHaveURL('/univers/camping');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Camping' }),
    ).toBeVisible();
  });

  test('une seule image est prioritaire', async ({ page }) => {
    // La page se diffuse par morceaux : on attend le contenu avant de compter.
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: "L'aventure commence ici.",
      }),
    ).toBeVisible();
    await expect(page.locator('main img').first()).toBeVisible();
    const priority = await page.locator('img[fetchpriority="high"]').count();
    // Le logo de l'en-tête exclu : l'unique image du contenu.
    const inMain = await page.locator('main img[fetchpriority="high"]').count();
    expect(inMain).toBe(1);
    expect(priority).toBeGreaterThanOrEqual(1);
  });
});

test.describe('menu', () => {
  test('ouvre un tiroir à gauche et mène à une technique', async ({ page }) => {
    await page.goto('/');
    await menuButton(page).click();
    const drawer = page.getByRole('dialog', { name: 'Menu' });
    await expect(drawer).toBeVisible();
    // À gauche, une fois l'animation d'ouverture finie.
    await expect.poll(async () => (await drawer.boundingBox())!.x).toBe(0);
    expect((await drawer.boundingBox())!.width).toBeLessThan(390);

    // Les trois univers viennent en premier, familles repliées.
    const universes = drawer.getByRole('list', { name: 'Univers' });
    await expect(universes.getByRole('link')).toHaveText([
      'Pêche',
      'Camping',
      'Plongée',
    ]);
    await expect(
      drawer.getByRole('heading', { name: 'Marques' }),
    ).toBeVisible();
    await expect(drawer.getByRole('link', { name: 'Spinning' })).toHaveCount(0);
    for (const link of [
      'Promos',
      'Livraison et paiement',
      'Contact',
      'À propos',
      'Appeler',
    ]) {
      await expect(drawer.getByRole('link', { name: link })).toBeVisible();
    }
    await expect(drawer.getByRole('link', { name: 'Akami' })).toHaveAttribute(
      'href',
      '/marque/akami',
    );

    // Pêche déplie ses familles et ses techniques ; Camping, les siennes.
    await drawer
      .getByRole('button', { name: 'Familles de l’univers Camping' })
      .click();
    await expect(drawer.getByRole('link', { name: 'Tentes' })).toBeVisible();
    await expect(drawer.getByRole('link', { name: 'Spinning' })).toHaveCount(0);
    await drawer
      .getByRole('button', { name: 'Familles de l’univers Pêche' })
      .click();
    await drawer.getByRole('link', { name: 'Spinning' }).click();
    await expect(page).toHaveURL('/categorie/spinning');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Spinning' }),
    ).toBeVisible();
    await expect(drawer).toBeHidden();
  });

  test('les sous-familles se déplient', async ({ page }) => {
    await page.goto('/');
    await menuButton(page).click();
    const drawer = page.getByRole('dialog', { name: 'Menu' });
    await drawer
      .getByRole('button', { name: 'Familles de l’univers Pêche' })
      .click();
    const toggle = drawer.getByRole('button', {
      name: 'Sous-familles de Leurres',
    });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(drawer.getByRole('link', { name: 'Turluttes' })).toHaveCount(
      0,
    );
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await drawer.getByRole('link', { name: 'Turluttes' }).click();
    await expect(page).toHaveURL('/categorie/turluttes');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Turluttes' }),
    ).toBeVisible();
  });

  test('accessibilité : focus piégé, Échap, fond, retour du focus', async ({
    page,
  }) => {
    await page.goto('/');
    const drawer = page.getByRole('dialog', { name: 'Menu' });
    const inside = () =>
      page.evaluate(
        () =>
          !!document
            .querySelector('dialog[open]')
            ?.contains(document.activeElement),
      );

    await menuButton(page).focus();
    await page.keyboard.press('Enter');
    await expect(drawer).toBeVisible();
    // Le focus est dans le tiroir, et y reste après de nombreuses tabulations.
    expect(await inside()).toBe(true);
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      expect(await inside()).toBe(true);
    }

    // Échap ferme, et le focus revient sur le bouton.
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(menuButton(page)).toBeFocused();

    // Un toucher sur le fond ferme aussi, le focus revient de même.
    await menuButton(page).click();
    await expect(drawer).toBeVisible();
    await page.mouse.click(375, 420);
    await expect(drawer).toBeHidden();
    await expect(menuButton(page)).toBeFocused();

    // Un toucher dans le tiroir ne le ferme pas.
    await menuButton(page).click();
    await drawer.getByRole('heading', { name: 'Marques' }).click();
    await expect(drawer).toBeVisible();
  });
});

test.describe('catégories', () => {
  test('l’onglet mène aux techniques et aux familles', async ({ page }) => {
    await page.goto('/');
    const tab = page
      .getByRole('navigation', { name: 'Navigation principale' })
      .getByRole('link', { name: 'Catégories' });
    await tab.click();
    await expect(page).toHaveURL('/categories');
    await expect(tab).toHaveAttribute('aria-current', 'page');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Catégories' }),
    ).toBeVisible();

    // Rangées par univers.
    const peche = page.getByRole('region', { name: 'Pêche' });
    await expect(page.getByRole('region', { name: 'Camping' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Plongée' })).toBeVisible();
    const techniques = peche.getByRole('list').first();
    expect(await techniques.getByRole('link').count()).toBe(4);
    // Deux colonnes sur téléphone.
    const [first, second, third] = await Promise.all(
      [0, 1, 2].map((i) => techniques.getByRole('link').nth(i).boundingBox()),
    );
    expect(Math.abs(first!.y - second!.y)).toBeLessThan(2);
    expect(third!.y).toBeGreaterThan(first!.y + 40);

    await expect(peche.getByRole('link', { name: /Cannes/ })).toContainText(
      'produits',
    );
    // Les sous-familles sont sous leur famille.
    const sub = peche.getByRole('list', {
      name: 'Sous-familles de Leurres',
    });
    for (const name of ['Leurres de spinning', 'Jigs', 'Turluttes']) {
      await expect(
        sub.getByRole('link', { name: new RegExp(name) }),
      ).toBeVisible();
    }
    // Camping et Plongée ont leurs familles.
    await expect(
      page
        .getByRole('region', { name: 'Camping' })
        .getByRole('link', { name: /Tentes/ }),
    ).toBeVisible();
    await expect(
      page
        .getByRole('region', { name: 'Plongée' })
        .getByRole('link', { name: /Palmes/ }),
    ).toBeVisible();
  });

  test('l’onglet reste actif sur une page de catégorie', async ({ page }) => {
    await page.goto('/categorie/leurres');
    await expect(
      page
        .getByRole('navigation', { name: 'Navigation principale' })
        .getByRole('link', { name: 'Catégories' }),
    ).toHaveAttribute('aria-current', 'page');
    await expect(
      page.getByRole('link', { name: /Turluttes/ }).first(),
    ).toBeVisible();
  });

  test('une catégorie ou une marque inconnue répond 404', async ({ page }) => {
    for (const path of ['/categorie/n-existe-pas', '/marque/n-existe-pas']) {
      const response = await page.goto(path);
      // Le code HTTP est le bon : la page ne se diffuse pas avant la vérification.
      expect(response?.status()).toBe(404);
      await expect(
        page.getByRole('heading', { name: 'Page introuvable' }),
      ).toBeVisible();
      await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute(
        'content',
        /noindex/,
      );
    }
  });
});
