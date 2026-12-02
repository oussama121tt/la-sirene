// Recherche publique et suggestions.
import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { normalizeSearch } from '../products/rules.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SearchIndexService } from './search-index.service.js';
import { buildFacets } from './search.facets.js';
import { buildTerms, parseQuery } from './search.filters.js';
import { loadScope } from './search.scope.js';

const DEFAULT_LIMIT = 24;
const UNAVAILABLE =
  'La recherche est temporairement indisponible. Réessayez dans quelques instants.';

const SORTS = {
  relevance: undefined,
  newest: ['createdAt:desc'],
  price_asc: ['priceMin:asc'],
  price_desc: ['priceMin:desc'],
  name: ['name:asc'],
};

@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly indexer: SearchIndexService,
  ) {}

  async search(raw: Record<string, unknown>) {
    const query = parseQuery(raw);
    const { params } = query;
    const q = params.q?.trim() ?? '';
    const page = params.page ?? 1;
    const limit = params.limit ?? DEFAULT_LIMIT;
    // Les refus (400, 404) sont décidés avant de contacter Meilisearch.
    const scope = await loadScope(
      this.prisma,
      params.category,
      params.subfamily,
    );
    const terms = buildTerms(query, scope);

    return this.guard(async () => {
      const declared = new Set(await this.indexer.ensureSettings());
      const index = this.indexer.index();
      const filter = terms.map((term) => term.filter);
      // « page » et « hitsPerPage » : le total renvoyé est exact.
      const result = await index.search(q, {
        filter: filter.length ? filter : undefined,
        sort: SORTS[params.sort ?? (q ? 'relevance' : 'newest')],
        page,
        hitsPerPage: limit,
        attributesToRetrieve: ['card'],
      });
      return {
        items: result.hits.map((hit) => hit.card),
        total: result.totalHits ?? 0,
        page,
        limit,
        facets:
          params.facets === 'false'
            ? null
            : await buildFacets(
                this.prisma,
                index,
                q,
                terms,
                scope,
                [...scope.attributes.keys()].filter((key) => declared.has(key)),
              ),
      };
    });
  }

  async suggest(q: string) {
    const needle = normalizeSearch(q);
    const matches = <T extends { name: string }>(entries: T[]) =>
      needle
        ? entries
            .filter((entry) => normalizeSearch(entry.name).includes(needle))
            .slice(0, 3)
        : [];
    const [scope, brands] = await Promise.all([
      loadScope(this.prisma, undefined),
      this.prisma.brand.findMany({
        where: { isActive: true },
        orderBy: [{ position: 'asc' }, { name: 'asc' }],
        select: { name: true, slug: true },
      }),
    ]);
    const active = new Set(scope.categories.map((entry) => entry.id));

    const products = await this.guard(async () => {
      await this.indexer.ensureSettings();
      const result = await this.indexer
        .index()
        .search(q.trim(), { limit: 6, attributesToRetrieve: ['card'] });
      return result.hits.map(({ card }) => ({
        name: card.name,
        href: card.href,
        image: card.image,
        price: card.price,
      }));
    });

    return {
      products,
      categories: matches(
        scope.categories.filter(
          (entry) => !entry.parentId || active.has(entry.parentId),
        ),
      ).map(({ name, slug }) => ({ name, href: `/categorie/${slug}` })),
      brands: matches(brands).map(({ name, slug }) => ({
        name,
        href: `/marque/${slug}`,
      })),
    };
  }

  /** Meilisearch en panne : 503 en français, et une trace dans le journal. */
  private async guard<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      this.indexer.forget();
      this.logger.error(
        'Meilisearch ne répond pas à la recherche publique.',
        error instanceof Error ? error.stack : String(error),
      );
      throw new ServiceUnavailableException(UNAVAILABLE);
    }
  }
}
