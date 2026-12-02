import { listMetadata } from './list-meta';
import { EMPTY_FILTERS } from './list-query';
import { pageMetadata } from './seo';

describe('pageMetadata', () => {
  it('donne canonique, Open Graph et Twitter', () => {
    const meta = pageMetadata({
      title: 'Promos',
      description: 'Les promotions.',
      path: '/promos',
    });
    expect(meta.title).toBe('Promos');
    expect(meta.alternates?.canonical).toBe('/promos');
    expect(meta.openGraph).toMatchObject({
      title: 'Promos | La Sirène',
      url: '/promos',
      siteName: 'La Sirène',
    });
    expect(meta.twitter).toMatchObject({ card: 'summary' });
    expect(meta.robots).toBeUndefined();
  });

  it('une image propre passe en grand format', () => {
    const meta = pageMetadata({
      title: 'X',
      description: 'd',
      path: '/x',
      image: { url: 'https://api/x-1600.webp', width: 1600, height: 1200 },
    });
    expect(meta.twitter).toMatchObject({ card: 'summary_large_image' });
    expect(meta.openGraph?.images).toEqual([
      { url: 'https://api/x-1600.webp', width: 1600, height: 1200 },
    ]);
  });

  it("l'accueil garde son titre complet", () => {
    expect(
      pageMetadata({
        title: 'La Sirène | Pêche',
        absoluteTitle: true,
        description: 'd',
        path: '/',
      }).title,
    ).toEqual({ absolute: 'La Sirène | Pêche' });
  });
});

describe('listMetadata', () => {
  const base = { title: 'Leurres', basePath: '/categorie/leurres', hidden: [] };

  it('page 1 sans filtre : indexable, canonique propre', () => {
    const meta = listMetadata({ ...base, filters: EMPTY_FILTERS });
    expect(meta.robots).toBeUndefined();
    expect(meta.alternates?.canonical).toBe('/categorie/leurres');
  });

  it('page 2 : canonique vers elle-même', () => {
    const meta = listMetadata({
      ...base,
      filters: { ...EMPTY_FILTERS, page: 2 },
    });
    expect(meta.alternates?.canonical).toBe('/categorie/leurres?page=2');
    expect(meta.robots).toBeUndefined();
  });

  it('filtres ou tri : noindex,follow, canonique sans filtre', () => {
    for (const filters of [
      { ...EMPTY_FILTERS, brand: ['sele'], page: 3 },
      { ...EMPTY_FILTERS, sort: 'name' as const },
    ]) {
      const meta = listMetadata({ ...base, filters });
      expect(meta.robots).toEqual({ index: false, follow: true });
      expect(meta.alternates?.canonical).toBe('/categorie/leurres');
    }
  });
});
