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
    // 2. La bannière : du texte (sans photo en base, le dégradé seul).
    const banner = page.getByRole('region', {
      name: 'Tout pour la pêche en mer',
    });
    await expect(
      banner.getByRole('heading', {
        level: 1,
        name: 'Tout pour la pêche en mer',
      }),
    ).toBeVisible();
    await expect(banner).toContainText(
      'Livraison partout en Tunisie · Paiement à la livraison',
    );
    await expect(banner.locator('img')).toHaveCount(0);
    await expect(
      banner.getByRole('link', { name: 'Voir les promos' }),
    ).toBeVisible();
    await expect(
      banner.getByRole('link', { name: 'Nos techniques' }),
    ).toBeVisible();

    // 3. Les techniques.
    const techniques = page.getByRole('list', { name: 'Nos techniques' });
    for (const name of [
      'Spinning',
      'Jigging',
      'Surfcasting',
      'Egging (calamar)',
    ]) {
      await expect(techniques.getByRole('link', { name })).toHaveCount(1);
    }
    // 4. Les promos du moment, avec un prix barré.
    await expect(
      page.getByRole('heading', { name: 'Promos du moment' }),
    ).toBeVisible();
    const promos = page.getByRole('list', { name: 'Promos du moment' });
    expect(await promos.getByRole('listitem').count()).toBeGreaterThan(0);
    await expect(promos.locator('s').first()).toBeVisible();
    // 5. Les familles : des cartes.
    const families = page.getByRole('region', { name: 'Nos familles' });
    for (const name of ['Cannes', 'Moulinets', 'Leurres', 'Bagagerie']) {
      await expect(families.getByRole('link', { name })).toBeVisible();
    }
    // 6. Les nouveautés, avec leur lien.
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
      page.getByRole('link', { name: 'Voir tout' }).nth(2),
    ).toHaveAttribute('href', '/recherche?sort=newest');
    // 7. Les marques.
    const brands = page.getByRole('region', { name: 'Nos marques' });
    for (const name of ['Akami', 'Sele', 'DTD', 'Alcedo']) {
      await expect(brands.getByRole('link', { name })).toHaveAttribute(
        'href',
        `/marque/${name.toLowerCase()}`,
      );
    }
    // 8. La réassurance.
    const promise = page.getByRole('region', { name: 'Nos engagements' });
    await expect(promise).toContainText('Livraison partout en Tunisie');
    await expect(promise).toContainText('Paiement à la livraison');
    await expect(
      promise.getByRole('link', { name: /Conseils par téléphone/ }),
    ).toHaveAttribute('href', /^tel:\+216/);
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

  test('« Voir les promos » ouvre la page des promotions', async ({ page }) => {
    await page.getByRole('link', { name: 'Voir les promos' }).click();
    await expect(page).toHaveURL('/promos');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Promos' }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: /Canne/ }).first(),
    ).toBeVisible();
  });

  test('« Nos techniques » conduit à la rangée des techniques', async ({
    page,
  }) => {
    await page.getByRole('link', { name: 'Nos techniques' }).first().click();
    await expect(page).toHaveURL('/#techniques');
    await expect(
      page.getByRole('list', { name: 'Nos techniques' }),
    ).toBeInViewport();
  });

  test('une seule image est prioritaire', async ({ page }) => {
    // La page se diffuse par morceaux : on attend le contenu avant de compter.
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Tout pour la pêche en mer',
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

    for (const heading of ['Techniques', 'Familles', 'Marques']) {
      await expect(
        drawer.getByRole('heading', { name: heading }),
      ).toBeVisible();
    }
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
    await drawer.getByRole('heading', { name: 'Techniques' }).click();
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

    const techniques = page.getByRole('region', { name: 'Techniques' });
    expect(await techniques.getByRole('link').count()).toBe(4);
    // Deux colonnes sur téléphone.
    const [first, second, third] = await Promise.all(
      [0, 1, 2].map((i) => techniques.getByRole('link').nth(i).boundingBox()),
    );
    expect(Math.abs(first!.y - second!.y)).toBeLessThan(2);
    expect(third!.y).toBeGreaterThan(first!.y + 40);

    const families = page.getByRole('region', { name: 'Familles' });
    await expect(families.getByRole('link', { name: /Cannes/ })).toContainText(
      'produits',
    );
    // Les sous-familles sont sous leur famille.
    const sub = families.getByRole('list', {
      name: 'Sous-familles de Leurres',
    });
    for (const name of ['Leurres de spinning', 'Jigs', 'Turluttes']) {
      await expect(
        sub.getByRole('link', { name: new RegExp(name) }),
      ).toBeVisible();
    }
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
