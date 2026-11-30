import { Module } from '@nestjs/common';
import { PublicCatalogController } from './public-catalog.controller.js';
import { PublicCatalogService } from './public-catalog.service.js';
import { PublicCacheInterceptor } from './public-cache.interceptor.js';

@Module({
  controllers: [PublicCatalogController],
  providers: [PublicCatalogService, PublicCacheInterceptor],
})
export class PublicCatalogModule {}
