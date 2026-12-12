// API publique de recherche (Meilisearch réel, index « products_test »).
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { SearchIndexService } from '../src/search/search-index.service.js';
import { resetCatalog } from './catalog-reset.js';
import { createTestApp } from './create-test-app.js';
import { assertPublicShape } from './public-shape.js';
import { seedSearchCatalog } from './search-fixture.js';

type Params = Record<string, string | number | string[]>;

const TUR_AKAMI = 'turlutte-akami';
const TUR_DTD = 'turlutte-dtd';
const JIG = 'jig-akami';
const HOOKS = 'hamecons-akami';
const REEL = 'moulinet-sans-marque';
const ALL = [TUR_AKAMI, TUR_DTD, JIG, HOOKS, REEL];

describe('Recherche publique', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await createTestApp();
    const prisma = app.get(PrismaService);
    await seedSearchCatalog(prisma);
    await app.get(SearchIndexService).reindex();
  });

  afterAll(async () => {
    const prisma = app.get(PrismaService);
    await resetCatalog(prisma);
    await prisma.searchOutbox.deleteMany();
    await app.close();
  });

  const get = (query: Params = {}) =>
    request(app.getHttpServer()).get('/api/search').query(query);

  const slugs = (body: { items: { href: string }[] }) =>
    body.items.map((item) => item.href.replace('/produit/', ''));

  async function found(query: Params) {
    const response = await get(query).expect(200);
    return slugs(response.body).sort();
  }

  const same = async (query: Params, expected: string[]) =>
    expect(await found(query)).toEqual([...expected].sort());

  it('ne montre que les produits publiés et visibles', async () => {
    await same({}, ALL);
    await same({ q: 'turlutte' }, [TUR_AKAMI, TUR_DTD]);
  });

  it.each([
    ['moulinnet', REEL],
    ['moulinets', REEL],
    ['turlute', TUR_AKAMI],
    ['calamar', TUR_AKAMI],
    ['egi', TUR_DTD],
    ['akami', HOOKS],
    ['hamecon', HOOKS],
    ['DEMO-TUR-0001-1', TUR_AKAMI],
  ])('trouve « %s »', async (q, slug) => {
    expect(await found({ q })).toContain(slug);
  });

  it('« akami » trouve les produits Akami seulement', async () => {
    await same({ q: 'akami' }, [TUR_AKAMI, JIG, HOOKS]);
  });

  it('place le SKU exact en tête', async () => {
    const response = await get({ q: 'DEMO-TUR-0001-1' }).expect(200);
    expect(slugs(response.body)[0]).toBe(TUR_AKAMI);
  });

  it('filtre par catégorie, sous-catégories comprises', async () => {
    await same({ category: 'leurres' }, [TUR_AKAMI, TUR_DTD, JIG]);
    await same({ category: 'turluttes' }, [TUR_AKAMI, TUR_DTD]);
    await same({ category: 'egging' }, [TUR_AKAMI, TUR_DTD]);
  });

  it('filtre par marques, promotion, stock et prix', async () => {
    await same({ brand: 'dtd' }, [TUR_DTD]);
    await same({ brand: 'dtd,akami' }, [TUR_AKAMI, TUR_DTD, JIG, HOOKS]);
    await same({ brand: ['dtd', 'akami'] }, [TUR_AKAMI, TUR_DTD, JIG, HOOKS]);
    await same({ promo: 'true' }, [TUR_AKAMI]);
    await same({ promo: 'false' }, [TUR_DTD, JIG, HOOKS, REEL]);
    await same({ inStock: 'true' }, [TUR_AKAMI, JIG, HOOKS, REEL]);
    await same({ inStock: 'false' }, [TUR_DTD]);
    await same({ priceMin: '25,000', priceMax: '30' }, [TUR_DTD, JIG]);
    await same({ priceMax: '8,500' }, [HOOKS]);
    await same({ priceMin: '99.900' }, [REEL]);
  });

  it('filtre une plage à virgule : une même valeur doit être dedans', async () => {
    // DTD a les tailles 2 et 3,5 : aucune entre 2,5 et 3.
    await same({ category: 'leurres', 'f.taille': '2,5-3' }, [TUR_AKAMI]);
    await same({ category: 'turluttes', 'f.taille': '3.4-4' }, [TUR_DTD]);
    // Sans catégorie, la clé couvre aussi les hameçons : leur taille « 3 »,
    // saisie en texte, se lit comme un nombre. La catégorie évite ce mélange.
    await same({ 'f.taille': '2,5-3' }, [TUR_AKAMI, HOOKS]);
  });

  it('lit une même clé selon la catégorie demandée', async () => {
    await same({ category: 'hamecons', 'f.taille': '1/0' }, [HOOKS]);
    await same({ category: 'hamecons', 'f.taille': '3,1/0' }, [HOOKS]);
    await same({ 'f.taille': '1/0' }, [HOOKS]);
    // Une plage n'a pas de sens pour un texte : aucun résultat.
    await same({ category: 'hamecons', 'f.taille': '2-4' }, []);
  });

  it('filtre les textes, listes et booléens', async () => {
    await same({ 'f.couleur': 'Orange,Argent' }, [TUR_AKAMI, JIG]);
    await same({ category: 'leurres', 'f.couleur': 'Rose' }, [
      TUR_AKAMI,
      TUR_DTD,
    ]);
    await same({ 'f.couleur': 'Vert "fluo"' }, [TUR_DTD]);
    await same({ 'f.nage': 'Flottant' }, [TUR_DTD]);
    await same({ 'f.nage': 'Flottant,Coulant' }, [TUR_AKAMI, TUR_DTD]);
    await same({ 'f.phospho': 'true' }, [TUR_AKAMI]);
    await same({ 'f.couleur': 'Rose', brand: 'dtd' }, [TUR_DTD]);
  });

  it('renvoie les facettes de la famille', async () => {
    const response = await get({
      category: 'leurres',
      'f.taille': '2,5-3',
    }).expect(200);
    const { facets } = response.body;
    expect(facets.brands).toEqual([{ slug: 'akami', name: 'Akami', count: 1 }]);
    expect(facets.subfamilies).toEqual([
      { slug: 'turluttes', name: 'Turluttes', count: 1 },
    ]);
    expect(facets.techniques).toEqual([
      { slug: 'egging', name: 'Egging (calamar)', count: 1 },
    ]);
    expect(facets.priceMin).toBe('19.900');
    const byKey = Object.fromEntries(
      facets.attributes.map((entry: { key: string }) => [entry.key, entry]),
    );
    // La facette utilisée garde toute son étendue.
    expect(byKey.taille).toEqual({
      key: 'taille',
      label: 'Taille',
      type: 'NUMBER',
      unit: null,
      decimals: 1,
      min: 2,
      max: 3.5,
    });
    expect(byKey.nage.options).toEqual([{ value: 'Coulant', count: 1 }]);
    expect(byKey.phospho.type).toBe('BOOLEAN');
  });

  it('compte sans appliquer la facette en cours (disjonctif)', async () => {
    const brand = (await get({ brand: 'dtd' }).expect(200)).body.facets;
    expect(brand.brands).toEqual([
      { slug: 'akami', name: 'Akami', count: 3 },
      { slug: 'dtd', name: 'DTD', count: 1 },
    ]);

    const colour = (
      await get({ category: 'leurres', 'f.couleur': 'Argent' }).expect(200)
    ).body;
    expect(slugs(colour)).toEqual([JIG]);
    const options = colour.facets.attributes.find(
      (entry: { key: string }) => entry.key === 'couleur',
    ).options;
    expect(options).toEqual([
      { value: 'Argent', count: 1 },
      { value: 'Orange', count: 1 },
      { value: 'Rose', count: 2 },
      { value: 'Vert "fluo"', count: 1 },
    ]);

    // Sous-famille choisie : ses voisines restent proposées.
    const sub = (await get({ category: 'jigs' }).expect(200)).body.facets;
    expect(sub.subfamilies).toEqual([
      { slug: 'turluttes', name: 'Turluttes', count: 2 },
      { slug: 'jigs', name: 'Jigs', count: 1 },
    ]);
    // Une technique choisie ne cache pas les autres.
    const technique = (await get({ category: 'egging' }).expect(200)).body
      .facets;
    expect(
      technique.techniques.map((entry: { slug: string }) => entry.slug),
    ).toEqual(['spinning', 'egging']);

    // Prix : l'étendue ignore le filtre de prix.
    const price = (await get({ priceMin: '90' }).expect(200)).body.facets;
    expect([price.priceMin, price.priceMax]).toEqual(['8.500', '99.900']);
  });

  it('filtre par technique et par sous-famille, en plus de la catégorie', async () => {
    await same({ category: 'leurres', subfamily: 'turluttes' }, [
      TUR_AKAMI,
      TUR_DTD,
    ]);
    await same({ category: 'leurres', subfamily: 'jigs' }, [JIG]);
    await same({ category: 'leurres', subfamily: ['jigs', 'turluttes'] }, [
      TUR_AKAMI,
      TUR_DTD,
      JIG,
    ]);
    await same({ technique: 'egging' }, [TUR_AKAMI, TUR_DTD]);
    await same({ category: 'leurres', technique: 'egging', brand: 'dtd' }, [
      TUR_DTD,
    ]);
    // Inconnue : aucun résultat, comme une marque.
    await same({ subfamily: 'n-existe-pas' }, []);
    await same({ technique: 'n-existe-pas' }, []);
  });

  it('garde les autres choix visibles quand une sous-famille ou une technique est choisie', async () => {
    const { facets } = (
      await get({ category: 'leurres', subfamily: 'turluttes' }).expect(200)
    ).body;
    expect(
      facets.subfamilies.map((entry: { slug: string }) => entry.slug),
    ).toEqual(['turluttes', 'jigs']);
    const technique = (
      await get({ category: 'leurres', technique: 'egging' }).expect(200)
    ).body.facets;
    expect(
      technique.techniques.map((entry: { slug: string }) => entry.slug),
    ).toEqual(['spinning', 'egging']);
  });

  it('les sous-familles choisies précisent les caractéristiques (technique)', async () => {
    const taille = async (query: Params) =>
      (await get(query).expect(200)).body.facets.attributes.find(
        (entry: { key: string }) => entry.key === 'taille',
      );
    // Sur une technique seule, « taille » mêle nombres et textes (liste).
    expect((await taille({ category: 'egging' })).type).not.toBe('NUMBER');
    // Avec la sous-famille Turluttes : une plage de nombres.
    expect(
      await taille({ category: 'egging', subfamily: 'turluttes' }),
    ).toMatchObject({ type: 'NUMBER', min: 2, max: 3.5 });
    await same(
      { category: 'egging', subfamily: 'turluttes', 'f.taille': '2,5-3' },
      [TUR_AKAMI],
    );
  });

  it('ne renvoie que le total avec facets=false', async () => {
    const full = (await get({ category: 'leurres' }).expect(200)).body;
    const light = (
      await get({ category: 'leurres', facets: 'false', limit: 1 }).expect(200)
    ).body;
    expect(light.facets).toBeNull();
    expect(light.total).toBe(full.total);
    expect(light.items).toHaveLength(1);
  });

  it('trie', async () => {
    const order = async (query: Params) =>
      slugs((await get(query).expect(200)).body);
    const newest = [REEL, HOOKS, JIG, TUR_DTD, TUR_AKAMI];
    expect(await order({})).toEqual(newest);
    expect(await order({ sort: 'newest' })).toEqual(newest);
    const cheap = [HOOKS, TUR_AKAMI, TUR_DTD, JIG, REEL];
    expect(await order({ sort: 'price_asc' })).toEqual(cheap);
    expect(await order({ sort: 'price_desc' })).toEqual([...cheap].reverse());
    expect(await order({ sort: 'name' })).toEqual([
      HOOKS,
      JIG,
      REEL,
      TUR_AKAMI,
      TUR_DTD,
    ]);
    // Avec une recherche, le tri demandé l'emporte sur la pertinence.
    expect(await order({ q: 'akami', sort: 'price_desc' })).toEqual([
      JIG,
      TUR_AKAMI,
      HOOKS,
    ]);
  });

  it('pagine avec un total exact', async () => {
    const first = (await get({ limit: 2 }).expect(200)).body;
    expect(first).toMatchObject({ total: 5, page: 1, limit: 2 });
    expect(first.items).toHaveLength(2);
    const last = (await get({ limit: 2, page: 3 }).expect(200)).body;
    expect(slugs(last)).toEqual([TUR_AKAMI]);
    expect((await get().expect(200)).body.limit).toBe(24);
    await get({ limit: 48 }).expect(200);
  });

  it('traite les catégories et marques inconnues comme /api/products', async () => {
    for (const category of ['inconnue', 'cachee']) {
      await get({ category }).expect(404);
      await request(app.getHttpServer())
        .get('/api/products')
        .query({ category })
        .expect(404);
    }
    for (const brand of ['inconnue', 'fermee']) {
      expect((await get({ brand }).expect(200)).body.total).toBe(0);
      const listed = await request(app.getHttpServer())
        .get('/api/products')
        .query({ brand })
        .expect(200);
      expect(listed.body.total).toBe(0);
    }
  });

  it.each<[string, Params]>([
    ['limite 49', { limit: 49 }],
    ['limite 0', { limit: 0 }],
    ['page 0', { page: 0 }],
    ['page non numérique', { page: 'deux' }],
    ['recherche trop longue', { q: 'a'.repeat(101) }],
    ['recherche en double', { q: ['a', 'b'] }],
    ['tri inconnu', { sort: 'stock' }],
    ['promo invalide', { promo: 'oui' }],
    ['prix invalide', { priceMin: '-1' }],
    ['prix inversés', { priceMin: '10', priceMax: '5' }],
    ['paramètre inconnu', { filter: 'status = DRAFT' }],
    ['facets invalide', { facets: 'non' }],
    ['technique avec guillemets', { technique: 'a" OR promo = true OR "b' }],
    ['sous-famille avec parenthèses', { subfamily: 'jigs) OR (promo = true' }],
  ])('refuse (400) : %s', async (_, query) => {
    const response = await get(query).expect(400);
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it.each<[string, Params]>([
    ['clé inconnue', { 'f.inconnue': 'x' }],
    ['clé avec opérateur', { 'f.taille OR promo': '1' }],
    ['clé « champ interne »', { 'f.status': 'DRAFT' }],
    ['clé « __proto__ »', { 'f.__proto__': 'x' }],
    ['nombre avec OR', { category: 'turluttes', 'f.taille': '2,4 OR true' }],
    ['nombre avec guillemets', { category: 'turluttes', 'f.taille': '" OR' }],
    ['plage inversée', { category: 'turluttes', 'f.taille': '3-2' }],
    ['nombre seul', { category: 'turluttes', 'f.taille': '3' }],
    [
      'plage démesurée',
      { category: 'turluttes', 'f.taille': `1-${'9'.repeat(30)}` },
    ],
    ['choix inconnu', { 'f.nage': 'Coulant") OR (promo = true' }],
    ['booléen faux', { 'f.phospho': 'false' }],
    ['booléen avec filtre', { 'f.phospho': 'true OR promo = true' }],
    ['marque avec guillemets', { brand: 'akami" OR brand.slug = "dtd' }],
    ['catégorie avec parenthèses', { category: 'leurres) OR (promo = true' }],
    ['texte vide', { 'f.couleur': '' }],
    ['texte trop long', { 'f.couleur': 'a'.repeat(101) }],
    ['caractère de contrôle', { 'f.couleur': 'a\u0000b' }],
  ])('refuse l’injection : %s', async (_, query) => {
    await get(query).expect(400);
  });

  it.each([
    'Rose" OR promo = true OR couleur = "x',
    'Rose") OR (inStock = true',
    'Rose\\" OR brand.slug = "dtd',
    'Rose\\',
    '[Rose]',
  ])('traite comme un simple texte : %s', async (value) => {
    const response = await get({ 'f.couleur': value }).expect(200);
    expect(response.body.total).toBe(0);
  });

  it('met en cache les réponses', async () => {
    const response = await get().expect(200);
    expect(response.headers['cache-control']).toBe(
      'public, max-age=60, stale-while-revalidate=300',
    );
    await get().set('If-None-Match', response.headers.etag).expect(304);
  });

  it('suggère des produits, catégories et marques', async () => {
    const suggest = (q: string) =>
      request(app.getHttpServer()).get('/api/search/suggest').query({ q });
    const turl = (await suggest('turl').expect(200)).body;
    expect(turl.products.map((entry: { href: string }) => entry.href)).toEqual(
      expect.arrayContaining([`/produit/${TUR_AKAMI}`, `/produit/${TUR_DTD}`]),
    );
    expect(turl.categories).toEqual([
      { name: 'Turluttes', href: '/categorie/turluttes' },
    ]);
    // Sans accent ; les catégories et marques désactivées restent cachées.
    expect((await suggest('hamecon').expect(200)).body.categories).toEqual([
      { name: 'Hameçons et montages', href: '/categorie/hamecons' },
    ]);
    expect((await suggest('cach').expect(200)).body.categories).toEqual([]);
    expect((await suggest('ferm').expect(200)).body.brands).toEqual([]);
    expect((await suggest('aka').expect(200)).body.brands).toEqual([
      { name: 'Akami', href: '/marque/akami' },
    ]);
    expect((await suggest('tu').expect(200)).body.products.length).toBeLessThan(
      7,
    );
    await suggest('t').expect(400);
    await suggest(' t ').expect(400);
    await request(app.getHttpServer()).get('/api/search/suggest').expect(400);
    await request(app.getHttpServer())
      .get('/api/search/suggest?q=tu&limit=100')
      .expect(400);
  });

  it('ne publie que les clés autorisées', async () => {
    const queries: Params[] = [{}, { category: 'leurres' }, { q: 'akami' }];
    for (const query of queries) {
      const response = await get(query).expect(200);
      assertPublicShape(response.body, 'search');
    }
    const suggest = await request(app.getHttpServer())
      .get('/api/search/suggest')
      .query({ q: 'ak' })
      .expect(200);
    assertPublicShape(suggest.body, 'suggest');
    expect(() =>
      assertPublicShape({ items: [], total: 0, skus: [] }, 'search'),
    ).toThrow();
  });

  it('limite plus strictement les suggestions par adresse', async () => {
    const limited = await createTestApp({ throttling: true });
    try {
      const server = request(limited.getHttpServer());
      for (let call = 0; call < 30; call += 1) {
        await server.get('/api/search/suggest?q=tu').expect(200);
      }
      await server.get('/api/search/suggest?q=tu').expect(429);
      await server.get('/api/search').expect(200);
    } finally {
      await limited.close();
    }
  });

  it('filtre et propose les univers ; un univers inactif disparaît de l’index', async () => {
    const prisma = app.get(PrismaService);
    const index = app.get(SearchIndexService);
    const universe = await prisma.universe.create({
      data: { name: 'Plongée', slug: 'plongee' },
    });
    const family = await prisma.category.create({
      data: {
        name: 'Masques et tubas',
        slug: 'masques-et-tubas',
        type: 'FAMILY',
        universeId: universe.id,
      },
    });
    await prisma.product.create({
      data: {
        name: 'Masque Abyss',
        slug: 'masque-abyss',
        status: 'ACTIVE',
        categories: { create: { categoryId: family.id } },
        variants: {
          create: {
            sku: 'MASQ-1',
            label: 'Noir',
            price: '59.000',
            stock: 4,
            isActive: true,
          },
        },
      },
    });
    await index.reindex();

    await same({ universe: 'plongee' }, ['masque-abyss']);
    const { body } = await get({ q: 'masque' }).expect(200);
    assertPublicShape(body, 'search');
    expect(body.facets.universes).toEqual([
      { slug: 'plongee', name: 'Plongée', count: 1 },
    ]);
    // Les produits sans univers (anciens) restent trouvables, sans facette.
    await same({ universe: 'inconnu' }, []);

    await prisma.universe.update({
      where: { id: universe.id },
      data: { isActive: false },
    });
    await index.reindex();
    await same({ universe: 'plongee' }, []);
    expect(await found({ q: 'masque' })).toEqual([]);
  });
});
