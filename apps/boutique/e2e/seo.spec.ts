// SEO : plan du site, robots.txt, balises de partage et données structurées.
import { expect, test, type Page } from '@playwright/test';

const SITE = 'http://localhost:3000';

const meta = (page: Page, selector: string) =>
  page.locator(selector).first().getAttribute('content');

/** Les blocs JSON-LD d'une page, lus comme le ferait un moteur de recherche. */
const jsonLd = async (page: Page) => {
  const scripts = await page
    .locator('script[type="application/ld+json"]')
    .allTextContents();
  return scripts.map((text) => ({ text, data: JSON.parse(text) }));
};

test.describe('fichiers pour les moteurs', () => {
  test('robots.txt : tout sauf /recherche et /api/, avec le plan du site', async ({
    request,
  }) => {
    const response = await request.get('/robots.txt');
    expect(response.status()).toBe(200);
    const body = await response.text();
    expect(body).toContain('User-Agent: *');
    expect(body).toContain('Allow: /');
    expect(body).toContain('Disallow: /recherche');
    expect(body).toContain('Disallow: /api/');
    expect(body).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  });

  test('sitemap.xml : pages fixes, catégories, marques et produits actifs', async ({
    request,
  }) => {
    const response = await request.get('/sitemap.xml');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('xml');
    const body = await response.text();
    for (const path of [
      '/',
      '/categories',
      '/promos',
      '/livraison-paiement',
      '/contact',
      '/a-propos',
      '/categorie/leurres',
      '/marque/akami',
      '/produit/turlutte-sele-eging',
    ]) {
      expect(body, path).toContain(`<loc>${SITE}${path}</loc>`);
    }
    // Un brouillon n'y figure pas, ni la recherche.
    expect(body).not.toContain('canne-spinning-akami-a-completer');
    expect(body).not.toContain('/recherche');
    expect(body).toContain('<lastmod>');
  });
});

test.describe('balises de chaque page publique', () => {
  const pages: [string, RegExp][] = [
    ['/', /^La Sirène \| Matériel de pêche en Tunisie$/],
    ['/categories', /^Catégories \| La Sirène$/],
    ['/categorie/leurres', /^Leurres.* \| La Sirène$/],
    ['/marque/akami', /^Akami \| La Sirène$/],
    ['/promos', /^Promos \| La Sirène$/],
    ['/produit/turlutte-sele-eging', /Turlutte Sele Eging Pro.* \| La Sirène$/],
    ['/contact', /^Contact \| La Sirène$/],
    ['/a-propos', /^À propos \| La Sirène$/],
    ['/livraison-paiement', /^Livraison et paiement \| La Sirène$/],
  ];

  for (const [path, title] of pages) {
    test(`${path} : titre, description, canonique, Open Graph, Twitter`, async ({
      page,
    }) => {
      await page.goto(path);
      await expect(page).toHaveTitle(title);
      expect(await meta(page, 'meta[name="description"]')).toMatch(/\S{3}/);
      // L'accueil s'écrit « http://localhost:3000 », avec ou sans barre finale.
      const here = path === '/' ? SITE : `${SITE}${path}`;
      expect(
        (await page
          .locator('link[rel="canonical"]')
          .getAttribute('href'))!.replace(/\/$/, ''),
      ).toBe(here);
      expect(await meta(page, 'meta[property="og:title"]')).toMatch(
        /La Sirène/,
      );
      expect(
        (await meta(page, 'meta[property="og:url"]'))!.replace(/\/$/, ''),
      ).toBe(here);
      expect(await meta(page, 'meta[property="og:site_name"]')).toBe(
        'La Sirène',
      );
      expect(await meta(page, 'meta[property="og:image"]')).toMatch(/^http/);
      expect(await meta(page, 'meta[name="twitter:card"]')).toMatch(/^summary/);
      expect(await meta(page, 'meta[name="twitter:title"]')).toMatch(/\S/);
      expect(await page.locator('meta[name="robots"]').count()).toBe(0);
    });
  }

  test('panier et compte ne sont pas référencés', async ({ page }) => {
    for (const path of ['/panier', '/compte']) {
      await page.goto(path);
      expect(await meta(page, 'meta[name="robots"]')).toMatch(/noindex/);
    }
  });
});

test.describe('données structurées', () => {
  test('fiche produit : Product avec une offre par variante, et BreadcrumbList', async ({
    page,
  }) => {
    await page.goto('/produit/turlutte-sele-eging');
    const blocks = await jsonLd(page);
    const product = blocks.find((b) => b.data['@type'] === 'Product')!.data;
    expect(product.name).toBe('Turlutte Sele Eging Pro');
    expect(product.brand.name).toBe('Sele');
    expect(product.offers).toHaveLength(4);
    for (const offer of product.offers) {
      expect(offer.priceCurrency).toBe('TND');
      expect(offer.price).toMatch(/^\d+\.\d{3}$/);
      expect(offer.availability).toMatch(/^https:\/\/schema\.org\//);
      expect(offer.url).toContain(`${SITE}/produit/turlutte-sele-eging?v=`);
    }
    expect(product.image[0]).toMatch(/-1600\.webp$/);

    const crumbs = blocks.find((b) => b.data['@type'] === 'BreadcrumbList')!
      .data.itemListElement;
    expect(crumbs.map((c: { name: string }) => c.name)).toEqual([
      'Accueil',
      'Pêche',
      'Leurres',
      'Turluttes',
      'Turlutte Sele Eging Pro',
    ]);
    expect(crumbs[0].item).toBe(`${SITE}/`);
  });

  test('catégorie : BreadcrumbList', async ({ page }) => {
    await page.goto('/categorie/turluttes');
    const crumbs = (await jsonLd(page)).find(
      (b) => b.data['@type'] === 'BreadcrumbList',
    )!.data.itemListElement;
    expect(crumbs.at(-1).name).toBe('Turluttes');
    expect(crumbs.at(-1).position).toBe(crumbs.length);
  });

  test('accueil : Organization avec les réglages de la boutique', async ({
    page,
  }) => {
    await page.goto('/');
    const org = (await jsonLd(page)).find(
      (b) => b.data['@type'] === 'Organization',
    )!.data;
    expect(org.name).toBe('La Sirène');
    expect(org.url).toBe(`${SITE}/`);
    expect(org.logo).toBe(`${SITE}/logo/logo-256.png`);
    expect(org.telephone).toMatch(/^\+216/);
    // Ni invention : l'adresse est celle saisie dans les réglages.
    expect(org.address.streetAddress).toBe('Rue du Port, Sfax');
  });

  test('aucun « < » dans une balise JSON-LD', async ({ page }) => {
    for (const path of ['/', '/produit/turlutte-sele-eging']) {
      await page.goto(path);
      for (const { text } of await jsonLd(page)) {
        expect(text).not.toContain('<');
      }
    }
  });
});
