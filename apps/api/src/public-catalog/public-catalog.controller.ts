import { Controller, Get, Param, Query, UseInterceptors } from '@nestjs/common';
import { Public } from '../auth/decorators.js';
import { PublicCacheInterceptor } from './public-cache.interceptor.js';
import { PublicCatalogService } from './public-catalog.service.js';
import { PublicProductsQuery, PublicSlugParam } from './public-catalog.dto.js';

@Public()
@UseInterceptors(PublicCacheInterceptor)
@Controller()
export class PublicCatalogController {
  constructor(private readonly catalog: PublicCatalogService) {}
  @Get('home') home() {
    return this.catalog.home();
  }
  @Get('sitemap') sitemap() {
    return this.catalog.sitemap();
  }
  @Get('products') products(@Query() query: PublicProductsQuery) {
    return this.catalog.products(query);
  }
  @Get('products/:slug') product(@Param() params: PublicSlugParam) {
    return this.catalog.product(params.slug);
  }
  @Get('categories/:slug') category(@Param() params: PublicSlugParam) {
    return this.catalog.category(params.slug);
  }
}
